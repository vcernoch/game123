// Wires together game logic, rendering and browser controls.
import {
  createGame, reachable, attackTargets, moveUnit, attack, buyUnit, endTurn, cityView, citySeenText, seenTerritoryOwner,
  unitAt, cityAt, getUnit, incomeOf, previewAttack, combatBreakdown, combatLines, tileAt, pathTo, nextActiveUnit, cityInfo,
  cloneState, drainEvents, migrateState, logFor, turnReport, trackText, headingText, headingUnitText, reportText, reportIsBad, sightingText, isUndoableMove, canFortify, fortify, canDigIn, digIn, setHold, plainMarch, canForceMarch, forceMarch, marchReach, canSentry, sentry, SENTRY_TEXT, canSkip, skipUnit, animSpeedOf, nextAnimSpeed, activeUnits, territoryOwner, cityResources, unitSummary, planRoute, setOrder, runOrders, cancelOrder, visibleTiles, exploredTiles, build, unitCost, hasBuilding,
  rankOf, rankMult, serviceText, wantedText, mentorText, epithetOf, epithetText, buildingCost, inspiredUnits, bountyFor, unitMove, factionOf, riverDefense, givesCover, screenable, screenGuard, guardName, flankers, zocTiles, threatTiles, standingOrders, ordersText, enemyReach, reachText, strikePlan, strikeText, carryOutStrikes, carryOutText, exportGame, importGame, saveFileName, slotRecord, readSlot, slotText, slotKey, turnCheckpoint, restartCheck, restartText, turnHistory, historyEntries, rewindCheck, historyText, parseSeed, restartOptions,
  upgradeOptions, upgradeUnit, canDisband, disbandRefund, disbandUnit, chargeReady, movesAfterAttack, pursuesInto,
  updateSightings, lastSeen, lastSeenAt, lastSeenText, ghostRange, ghostRangeText, armyOverview, ARMY_STATUS, ruinBelieved,
  canExplore, setExplore, setPatrol, onPatrol, goHeal, healTrip, healTripOf, healTripText, setFollow, followingId, followersOf, moveFollowers, canPillage, pillageKind, pillage, isPillaged, pillageTurnsLeft, canRepair, repair,
  rallyPath, setRally, clearRally, swapPartners, swapUnits, canBuildRoad, buildRoad, canFell, fellForest, canPlant, plantForest, saplingRoundsLeft, canFarm, buildFarm, farmCities, canStockade, buildStockade, canBeacon, lightBeacon, beaconReveals, beaconSight, beaconAlarms, alarmText, timelineFor, adviseTurn, suggestRecruit, growthText, tradeText, tradeRoute, unrestText, breachText, wallRepairCost, wallRepairProblem, repairWalls, siegeText, siegePlan, siegePlanText, focusOf, focusText, setFocus, levy, levyProblem, setRecruitOrder, clearRecruitOrder, recruitOrderText, setBuildOrder, clearBuildOrder, buildOrderText, enemyTurnReplay,
  perkAttackMult, perkOptions, perkChoices, perkText, learnPerk, seasonInfo, seasonStarted, riverCrossCost, frostBound, frostLoss, harvestGold, winterCamp, campSaves, incomeLedger, lostText, sackRisk,
  attackOutlook, attackOutlooks, outlookText, moveExposure, exposureText, vantagePoints, vantageAt, vantageText, healForecast, healText, healAt, restSpot, restText, coverSpot, coverText,
  canAim, aimProblem, takeAim, aimTiles, aimWarning, minimapInfo, minimapText, minimapTarget, mapKey, mapKeySummary, cityList, cityRowText, cityListText,
  placePin, pinsOf, pinAt, clearPins, carryPins, pinText, pinTipText, pinLabel,
  gameScore, scoreLines, recordEntry, cleanRecords, addRecord, recordText, recordBannerText, gameKey,
  addMedals, cleanMedals, medalRows, medalSummary, medalBannerText, addCareer, cleanCareer, careerEntry, careerSummary, careerLines, careerBannerText,
  dailyDay, dailyChallenge, dailyOf, dailyDate, dailyText, dailyResult, dailyResultText,
  dailyWeek, dailyWeekTip, dailyStreak, dailyStreakText, shareText,
  challengeOf, challengeCode, parseChallenge, challengeLink, challengeText, parseRival, rivalText, rivalOutcome, rivalLine,
  enemyIntel, intelText, intelSummary, intelRowText, rangeAt, hilltopAt, renameHero, heroNameProblem, turnWrapUp, wrapUpParts, openGateText, killLeftText,
  cycleCity, cycleReadyCity, recruitSuggested, suggestBuilding, buildSuggested, cycleEnemy,
} from './game.js';
import { createAnimator } from './anim.js';
import { decideTap, cursorStep, cursorStart, cursorHome } from './input.js';
import { createSound, soundFor } from './sound.js';
import { chartSvg, summaryRows, hallOfFameHtml, timelineHtml } from './stats.js';
import { GAME_VERSION, GAME_DATE } from './version.js';
import { runAITurn } from './ai.js';
import { SHORTCUTS, keyAction, recruitKey } from './keys.js';
import { render, renderMinimap, canvasSize, boardScale, pickHex, tileCenter, drawKeySample, HEX_SIZE } from './render.js';
import { key, neighbors, distance } from './hex.js';
import {
  UNIT_TYPES, TERRAIN, WRAP_UP, PLAYERS, DIFFICULTY, BUILDINGS, RANKS, FACTIONS, MAP_SIZES, MINIMAP, RIVER, HAPPENINGS, FORTIFY, FORCED_MARCH, TERRITORY, ECONOMY, RESOURCES, HIGH_GROUND, HILLTOP, AMBUSH, VENGEANCE, TANGLE, CHARGE, INSPIRE, RUINS, PILLAGE, REPAIR, ROADWORK, TIMBER, PLANTING, FARMS, STOCKADE, BEACON, SENTRY, FOCUS, LEVY, PERKS, SEASONS, LEDGER, OUTLOOK, BREACH, OVERWATCH, COVER, SCREEN, SAVE_SLOTS, PINS, HEROES,
} from './rules.js';

const SAVE_KEY = 'game123-save';
const PREFS_KEY = 'game123-prefs';
const TURN_KEY = 'game123-turnstart'; // checkpoint of how the player's current turn began
const HISTORY_KEY = 'game123-history'; // how the last few own turns began (turnHistory)
const RECORDS_KEY = 'game123-records'; // best scores of finished games (addRecord)
const MEDALS_KEY = 'game123-medals'; // medals earned across games (addMedals)
const CAREER_KEY = 'game123-career'; // every finished game, for the career totals (addCareer)
const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);

const hadSave = !!load();
let state = load() || createGame({ seed: randomSeed() });
let selectedId = null;
let selectedCityId = null;
let hover = null;
let cursor = null;         // keyboard map cursor {q,r} (arrow keys), null while the mouse is in charge
let aiRunning = false;
let pending = null;        // touch: target awaiting confirmation by a second tap
let rallyPick = null;      // id of the city whose rally point the player is picking on the map
let swapPick = null;       // id of the unit that is picking a neighbour to swap places with
let patrolPick = null;     // id of the unit whose patrol's far end the player is picking on the map
let patrolStatus = '';
let followPick = null;     // id of the unit for which the player is picking a unit to follow
let followStatus = '';     // why the last follow pick was refused (shown in the unit panel until the next pick)     // why the last patrol pick was refused (shown in the unit panel until the next pick)
let pinMode = null;        // pin mode: the pin kind a tap places (null = off)
let pinChoice = 'attack';  // the pin kind chosen last, for the next time pin mode is turned on
let pinStatus = '';        // what the last pin tap did (shown in the pin panel)
let lastPointer = 'mouse'; // type of the last pointer (mouse / touch / pen)
let endArmed = false;      // end-turn reminder: the first press only asks for confirmation
let endArmTimer = null;
let disbandArmed = null;   // id of the unit whose Disband button was pressed once (asks for a second press)
let disbandArmTimer = null;
let undoStack = [];        // states before undoable moves this turn (memory only)
let turnStart = null;      // checkpoint text of how this turn began (mirrored in localStorage under TURN_KEY)
let restartArmed = false;  // "Restart turn" was pressed once and waits for the confirming press
let restartTimer = null;
let lossMarks = [];        // tiles where the player lost units/cities in the last enemy turn (memory only)
let sightIds = [];         // ids of enemy units that came into sight in the last enemy turn (memory only)
let tracks = [];           // where the player saw enemy units walk in the last enemy turn (enemyTracks, memory only)
let headings = [];         // which own city those trails close in on (enemyHeadings, memory only)
let enemyReplay = null;    // the last enemy turn to watch again: { before, events, seen } (memory only, until the turn ends)
let replaying = false;
let ping = null;           // { q, r, start }: a tile a chronicle entry points at, drawn as a fading ring
const PING_MS = 1600;
const sound = createSound();
sound.enabled = loadPrefs().sound !== false;
const anim = createAnimator(
  drawBoard,
  (st, q, r) => visibleTiles(st, 0).has(key(q, r)),
  (ev) => sound.play(soundFor(ev, 0)),
);
let lastWinner = state.winner;
let showThreats = false; // threat overlay, set from the preferences below
let showOrders = false; // orders overlay, set from the preferences below
let reducedMotion = false;
try {
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
} catch { /* old browser */ }
let animSpeed = animSpeedOf(loadPrefs().animSpeed, reducedMotion); // see ANIM_SPEEDS
anim.speed = animSpeed.mult;

// Unit on a tile, only if the player can see it (enemy units in fog are treated as absent).
function seenUnitAt(q, r) {
  const u = unitAt(state, q, r);
  return u && (u.owner === 0 || visibleTiles(state, 0).has(key(q, r))) ? u : null;
}

// The player can't act while the AI is playing or an animation is running.
const busy = () => aiRunning || anim.busy;

function randomSeed() {
  return Math.floor(Math.random() * 1e9);
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* no storage */ }
}

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return migrateState(s);
  } catch {
    return null;
  }
}

function resize() {
  const { w, h } = canvasSize(state);
  // a map shown larger than its natural size (wide screens) gets a finer backing store, so it stays sharp
  const scale = (window.devicePixelRatio || 1) * boardScale(canvas.clientWidth, w);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.style.aspectRatio = `${w} / ${h}`;
  canvas.style.setProperty('--map-ratio', (w / h).toFixed(4)); // the CSS fits the map into the window height
  canvas.style.setProperty('--zoom-w', `${Math.round(w)}px`); // zoomed map at natural size
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}

// The board's displayed size changes with the window (and with the map size): sharpen the backing store again.
let shownWidth = 0;
if (typeof ResizeObserver === 'function') {
  new ResizeObserver(() => {
    const cw = canvas.clientWidth;
    if (!cw || Math.abs(cw - shownWidth) < 1) return;
    shownWidth = cw;
    resize();
    draw();
  }).observe(canvas);
}

// Escapes text for innerHTML (unit names may come from an imported save file).
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const fmt = (x) => (Math.round(x * 10) / 10).toLocaleString('en-US');

// "Veteran ★ · XP 4/7" – rank and progress to the next one.
function rankLine(u) {
  const r = rankOf(u);
  const next = RANKS[r + 1];
  const kills = u.kills ? ` · ${u.kills} kill${u.kills === 1 ? '' : 's'}` : '';
  return `${RANKS[r].name} ${RANKS[r].symbol} · XP ${u.xp || 0}${next ? `/${next.xp}` : ''}${kills}`;
}

// Perk choice after a promotion: one button per perk the unit can still learn (free, doesn't end its turn).
function perkPanel(u) {
  const n = perkChoices(u);
  let html = `<h4>★ Choose a perk${n > 1 ? ` (${n})` : ''}</h4><div class="focus-btns perk-btns">`;
  for (const p of perkOptions(u)) {
    const k = PERKS.kinds[p];
    html += `<button data-perk="${p}" class="secondary" title="${k.name}: ${k.desc} – for life, free, doesn't use the unit's turn">${k.icon} ${k.name}</button>`;
  }
  return `${html}</div>`;
}

// ---------- renaming heroes ----------
let renameId = null; // id of the hero the rename dialog is for

const canRename = (u) => !!u && !!u.name && u.owner === 0 && !busy() && state.winner === null;

function openRename() {
  const u = selectedUnit();
  if (!canRename(u)) return;
  renameId = u.id;
  $('rename-label').textContent = `New name for ${u.name} the ${UNIT_TYPES[u.type].name}`;
  $('rename-input').value = u.name;
  $('rename-input').maxLength = HEROES.renameMax;
  $('rename-problem').textContent = '';
  $('rename-dialog').showModal();
  $('rename-input').select();
}

function submitRename() {
  const u = renameId === null ? null : getUnit(state, renameId);
  const name = $('rename-input').value;
  const problem = u ? heroNameProblem(state, u, name) : 'no such unit';
  if (problem === 'that is already its name') { $('rename-dialog').close(); return; }
  if (problem || !renameHero(state, u.id, name)) { $('rename-problem').textContent = `✖ ${problem || 'not possible'}`; return; }
  // the moves that can still be undone keep the new name, so an undo doesn't quietly take it back
  for (const snap of undoStack) {
    const old = getUnit(snap, u.id);
    if (old) old.name = u.name;
  }
  $('rename-dialog').close();
  sound.play('click');
  save();
  draw();
}

$('rename-form').addEventListener('submit', (ev) => { ev.preventDefault(); submitRename(); });
$('rename-cancel').addEventListener('click', () => $('rename-dialog').close());
$('rename-input').addEventListener('input', () => { $('rename-problem').textContent = ''; });

function perkSelected(perk) {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !learnPerk(state, u.id, perk)) return;
  drainEvents(state);
  undoStack = []; // an undo would quietly take the perk back
  save();
  sound.play('click');
  draw();
}

// "Inspires 2 units next to it (+10 % defense)" for a named hero.
function inspireLine(u) {
  if (!u.name) return '';
  const n = inspiredUnits(state, u).length;
  const who = n ? `${n} unit${n === 1 ? '' : 's'} next to it` : 'units next to it';
  return `<p class="inspire">Inspires ${who} (+${Math.round(INSPIRE.defBonus * 100)} % defense)</p>`;
}

// "🛡 Screened by a Warrior …" for an own archer or catapult (or how to screen it).
function screenLine(u) {
  if (u.owner !== 0 || !screenable(u)) return '';
  const pct = Math.round(SCREEN.defBonus * 100);
  const guard = screenGuard(state, u);
  if (guard) return `<p class="screen">🛡 Screened by ${esc(guardName(guard))}: +${pct} % defense against melee</p>`;
  // the hint only when it matters: a visible enemy melee unit within 3 tiles
  const vis = visibleTiles(state, 0);
  const rush = state.units.some((e) => e.owner !== u.owner && UNIT_TYPES[e.type].range === 1 && distance(e, u) <= 3 && vis.has(key(e.q, e.r)));
  return rush ? `<p class="hint">🛡 Unscreened: a melee unit of yours next to it would add +${pct} % defense against melee</p>` : '';
}

// "💰 Bounty on its head: 6 gold" for a named hero (own: what the enemy earns; enemy: what you earn).
function bountyLine(u) {
  const gold = bountyFor(u);
  if (!gold) return '';
  const who = u.owner === 0 ? 'the enemy earns' : 'you earn';
  return `<p class="bounty">💰 Bounty on its head: ${gold} gold (${who} it for destroying it)</p>`;
}

// "🎯 Wanted: it slew Aldric …" on an enemy the player hunts, "🎯 Hunted: …" on an own unit the enemy hunts.
function wantedLine(u) {
  const text = state.winner === null ? wantedText(state, u, 0) : '';
  return text ? `<p class="wanted">${esc(text)}</p>` : '';
}

// "🏷 Known as “the Slayer” …" on any hero that earned one, the nearest goal on an own hero (see EPITHETS).
function epithetLine(u) {
  const text = epithetText(u, 0);
  return text ? `<p class="epithet-line">${esc(text)}</p>` : '';
}

// "🎓 Learns from Edda …" / "🎓 Teaches the Warrior next to it …" on an own unit (see MENTOR).
function mentorLine(u) {
  const text = mentorText(state, u, 0);
  return text ? `<p class="mentor">${esc(text)}</p>` : '';
}

// "⚔ In reach: 1 sure kill, 2 favourable" – the outlook of the enemies an own unit can attack now.
function outlookLine(u) {
  if (u.owner !== 0 || state.current !== 0 || busy()) return '';
  const text = outlookText(attackOutlooks(state, u, visibleTiles(state, 0)));
  return text ? `<p class="outlook">⚔ In reach: ${text}</p>` : '';
}

// "Attack", "Attack across a river", "Flanking attack +20 %" … for the attack preview.
function attackLabel(attacker, target, preview) {
  let label = riverDefense(state, attacker, target) ? 'Attack across a river' : 'Attack';
  if (preview.flank) label = `${label.replace('Attack', 'Flanking attack')} (+${Math.round(preview.flank * 100)} %)`;
  if (preview.high) label += ` · high ground +${Math.round(preview.high * 100)} %`;
  if (preview.hilltop) label += ' · ⛰ hilltop shot (range +' + HILLTOP.bonus + ')';
  if (preview.counterHilltop) label += ' · ⛰ it shoots back from its hilltop';
  if (preview.charge) label += ` · charge +${Math.round(preview.charge * 100)} %`;
  if (preview.sortie) label += ` · sortie +${Math.round(preview.sortie * 100)} %`;
  if (preview.ambush) label += ` · 🌳 ambush from the woods +${Math.round(preview.ambush * 100)} %`;
  if (preview.vengeance) label += ` · ${VENGEANCE.icon} vengeance for ${esc(target.wanted.hero)} +${Math.round(preview.vengeance * 100)} %`;
  if (preview.tangled) label += ' · 🐎 rider tangled in the trees (no forest defense)';
  if (preview.breach) label += ` · 🧱 breaches the walls for ${BREACH.turns} turns`;
  if (preview.stockade) label += ` · target behind a stockade (defense +${Math.round(preview.stockade * 100)} %)`;
  if (preview.cover) label += ` · 🌲 target in cover (defense +${Math.round(preview.cover * 100)} % against shots)`;
  if (preview.counterCover) label += ` · 🌲 your cover blunts the shot back`;
  if (preview.screen) label += ` · 🛡 target screened (defense +${Math.round(preview.screen * 100)} % against melee)`;
  if (preview.counterScreen) label += ` · 🛡 your screen blunts the blow back`;
  if (preview.inspired) label += ` · target inspired (defense +${Math.round(preview.inspired * 100)} %)`;
  const keep = preview.dies ? 0 : movesAfterAttack(state, attacker);
  if (keep > 0) label += ` · then ${fmt(keep)} move to pull back`;
  if (preview.kills && pursuesInto(state, attacker, target)) label += ' · then it can advance';
  if (preview.bounty) label += ` · 💰 bounty +${preview.bounty} gold`;
  if (preview.bountyLost) label += ` · your hero falls: the enemy gets a ${preview.bountyLost} gold bounty`;
  return label;
}

// The factors behind an attack preview (combatBreakdown), one muted line each.
function breakdownHtml(attacker, target) {
  const lines = combatLines(combatBreakdown(state, attacker, target));
  return `<span class="breakdown">${lines.map(esc).join('<br>')}</span>`;
}

function selectedUnit() {
  return selectedId ? getUnit(state, selectedId) : null;
}

function draw() {
  drawBoard();
  updateHud();
  renderRestart();
  drawMinimap(true);
}

// ---------- minimap (phone, zoomed map) ----------
// The overview is shown only while the map is zoomed. The tile picture is rebuilt on every redraw
// (fresh = true from draw()); scrolling the map only moves the frame.
let minimapCache = null;

function minimapShown() {
  return canvas.parentElement.classList.contains('zoomed') && getComputedStyle($('zoom')).display !== 'none';
}

// The part of the big map in view, in big-map pixels.
function minimapFrame() {
  const wrap = canvas.parentElement;
  const k = canvasSize(state).w / canvas.clientWidth;
  return { x: wrap.scrollLeft * k, y: wrap.scrollTop * k, w: wrap.clientWidth * k, h: wrap.clientHeight * k };
}

function drawMinimap(fresh) {
  const box = $('minimap-box');
  const show = minimapShown();
  box.hidden = !show;
  if (!show) return;
  const mini = $('minimap');
  const big = canvasSize(state);
  const w = MINIMAP.width;
  const h = Math.round((w * big.h) / big.w);
  const dpr = window.devicePixelRatio || 1;
  if (mini.width !== Math.round(w * dpr) || mini.height !== Math.round(h * dpr)) {
    mini.width = Math.round(w * dpr);
    mini.height = Math.round(h * dpr);
    mini.style.height = `${h}px`;
  }
  // a few hundred tiles – cheap enough to rebuild on every redraw while shown (the phone has no hover redraws)
  if (fresh || !minimapCache) minimapCache = minimapInfo(state, 0);
  if (!minimapCache) return;
  const mctx = mini.getContext('2d');
  mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderMinimap(mctx, state, minimapCache, w, h, minimapFrame());
  $('minimap-text').textContent = state.fog ? minimapText(minimapCache) : '';
}

// Tapping or dragging on the minimap centres the zoomed map there.
function minimapJump(ev) {
  const mini = $('minimap');
  const rect = mini.getBoundingClientRect();
  const big = canvasSize(state);
  const p = minimapTarget(ev.clientX - rect.left, ev.clientY - rect.top, { w: rect.width, h: rect.height }, big);
  const wrap = canvas.parentElement;
  const k = canvas.clientWidth / big.w;
  wrap.scrollTo({ left: p.x * k - wrap.clientWidth / 2, top: p.y * k - wrap.clientHeight / 2 });
  drawMinimap(false);
}

// What route to draw: a move this turn (solid), a multi-turn order to the hovered tile (dashed,
// with the number of turns), or the selected unit's current order.
function pathView(u, mine) {
  if (!mine) return {};
  if (hover && !seenUnitAt(hover.q, hover.r)) {
    const near = pathTo(state, u, hover.q, hover.r);
    if (near) return { path: near };
    const far = planRoute(state, u, hover.q, hover.r);
    if (far) return { path: far.path, pathTurns: far.turns };
  }
  if (u.goto) {
    const cur = planRoute(state, u, u.goto.q, u.goto.r);
    if (cur) return { path: cur.path, pathTurns: cur.turns, pathFaint: true };
  }
  return {};
}

// Move exposure of the selected unit on a tile, as the player sees it (visible enemies, explored land).
function exposureAt(u, q, r) {
  return moveExposure(state, u, q, r, visibleTiles(state, 0), exploredTiles(state, 0));
}

// Vantage points of the selected unit as the player sees it (visible enemies only).
function vantageView(u) {
  return vantagePoints(state, u, visibleTiles(state, 0));
}

// "🌳 Ambush from the woods: …" for a move target of the selected unit ('' when the tile is no vantage point).
function vantageMoveText(u, q, r) {
  return vantageText(state, vantageAt(vantageView(u), q, r));
}

// The exposure badge at the end of a move this turn: { q, r, kind, count } or null.
function exposureView(u, view) {
  if (!view.path || view.pathTurns || view.pathFaint || !hover) return null;
  const end = view.path[view.path.length - 1];
  const exp = exposureAt(u, end.q, end.r);
  return { q: end.q, r: end.r, kind: exp.kind, count: exp.attackers.length + exp.volleys };
}

// Tiles covered by aiming archers: Map key -> 'enemy' | 'own'. With an own unit selected on your turn, the zones
// of every aiming enemy you can see (where a move gets shot at); a selected aiming archer adds its own zone.
function aimView(u, mine) {
  const zones = new Map();
  const vis = visibleTiles(state, 0);
  if (mine) {
    for (const a of state.units) {
      if (a.overwatch && a.owner !== 0 && vis.has(key(a.q, a.r))) for (const k of aimTiles(state, a)) zones.set(k, 'enemy');
    }
  }
  if (u && u.overwatch && (u.owner === 0 || vis.has(key(u.q, u.r)))) {
    for (const k of aimTiles(state, u)) if (!zones.has(k)) zones.set(k, u.owner === 0 ? 'own' : 'enemy');
  }
  return zones.size ? zones : null;
}

// Move tooltip / touch confirmation line: aiming enemies you can see that would shoot on the way.
function aimMoveText(u, q, r) {
  return aimWarning(state, u, q, r, visibleTiles(state, 0));
}

// The last-seen marker under the pointer (or the tile tapped / picked in the enemy panel), when nothing
// else is there, and where that enemy could be by the end of its next turn.
function hoveredGhost() {
  if (!hover || state.winner !== null || seenUnitAt(hover.q, hover.r)) return null;
  return lastSeenAt(state, 0, hover.q, hover.r);
}

function ghostRangeView() {
  const g = hoveredGhost();
  return g ? ghostRange(state, g, 0) : null;
}

// Next-turn reach of a selected visible enemy unit (tiles it could move to / strike, own units it threatens).
function reachOf(u) {
  if (!u || u.owner === 0 || busy() || state.winner !== null) return null;
  return enemyReach(state, u, 0, visibleTiles(state, 0), exploredTiles(state, 0));
}

function reachView(u) {
  const r = reachOf(u);
  return r ? { moves: r.moves, strikes: r.strikes, targets: new Set(r.targets.map((t) => t.id)) } : null;
}

// Unit panel line for a selected enemy unit: what it could do next turn.
function reachLine(u) {
  const r = reachOf(u);
  if (!r) return '';
  const danger = r.targets.some((t) => t.fatal) ? ' danger' : r.targets.length || r.cities.length ? ' warn' : '';
  return `<p class="reach${danger}">👣 ${esc(reachText(state, r))}</p>`;
}

// Own units that could still attack a selected visible enemy unit this turn (strike planner).
function strikesOf(u) {
  if (!u || u.owner === 0 || busy()) return null;
  return strikePlan(state, u, 0, visibleTiles(state, 0));
}

function strikeLine(u) {
  const p = strikesOf(u);
  if (!p) return '';
  const cls = p.enough ? ' good' : p.strikes.length ? '' : ' none';
  // a plan of 2+ strikes can be carried out in one go (Q)
  const needed = p.strikes.filter((x) => !x.spare).length;
  const btn = needed > 1 && state.current === 0
    ? `<button data-strike-plan class="wide-btn strike-plan" title="Move everyone who has to move, then strike in this order (Q)">▶ Strike in this order (${needed})</button>` : '';
  return `<p class="strikes${cls}">⚔ ${esc(strikeText(state, p))}</p>${btn}`;
}

// Carries out the strike plan against the selected enemy unit (Q / panel button), animated like other actions.
function strikePlanSelected() {
  if (busy() || state.winner !== null || state.current !== 0) return;
  const target = selectedUnit();
  if (!target || target.owner === 0) return;
  const name = target.name ? `hero ${target.name}` : UNIT_TYPES[target.type].name;
  const before = cloneState(state);
  const res = carryOutStrikes(state, target.id, 0, visibleTiles(state, 0));
  if (!res) return;
  undoStack = [];
  pending = null;
  if (res.destroyed) selectedId = null;
  showNotice([], [carryOutText(state, res, name)]);
  afterAction(before);
}

// Map badges on the own units of the strike plan: unit id -> { damage, kind, moved, order }. Strikes not
// needed after the kill get no badge; the order number shows only when more than one strike is needed.
function strikeView(u) {
  const p = strikesOf(u);
  const needed = p ? p.strikes.filter((s) => !s.spare) : [];
  if (!needed.length) return null;
  return new Map(needed.map((s) => [s.id, { damage: s.damage, kind: s.kind, moved: s.moved, order: needed.length > 1 ? s.order : null }]));
}

// Own units that would flank the hovered attack target of the selected unit (for the ⚔ badges).
function flankView(u) {
  const at = pending || hover; // touch: the target awaiting confirmation
  const target = at && seenUnitAt(at.q, at.r);
  if (!target || !attackTargets(state, u).includes(target)) return null;
  return new Set(flankers(state, u, target).map((f) => f.id));
}

// Rally flags of own cities; the selected city's route to its flag, or – while picking – to the hovered tile.
function rallyView() {
  if (busy()) return {};
  const rallies = state.cities.filter((c) => c.owner === 0 && c.rally).map((c) => ({ ...c.rally, selected: c.id === selectedCityId }));
  const city = state.cities.find((c) => c.id === (rallyPick ?? selectedCityId));
  let rallyLine = null;
  if (city && city.owner === 0) {
    const to = rallyPick !== null ? hover : city.rally;
    rallyLine = to ? rallyPath(state, city, to.q, to.r) : null;
  }
  return { rallies, rallyLine, rallyPicking: rallyPick !== null };
}

// The pulsing ring of a chronicle entry's tile, or null once it has faded.
function pingView() {
  if (!ping) return null;
  const age = (performance.now() - ping.start) / PING_MS;
  if (age >= 1) { ping = null; return null; }
  return { q: ping.q, r: ping.r, age };
}

// Points at the tile of a chronicle entry: scrolls it into view and pulses a ring on it for a moment.
function pingTile(q, r) {
  if (!state.tiles[key(q, r)]) return;
  const first = !ping;
  ping = { q, r, start: performance.now() };
  bringIntoView(q, r);
  if (!first) return; // the running loop picks up the new ping
  const frame = () => {
    drawBoard();
    if (ping) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Pin mode with a mouse: a faint pin where a click would place one (an empty, explored tile).
function pinHoverView() {
  if (!pinMode || !hover || lastPointer !== 'mouse' || pinAt(state, 0, hover.q, hover.r)) return null;
  if (!exploredTiles(state, 0).has(key(hover.q, hover.r))) return null;
  return { q: hover.q, r: hover.r, kind: pinMode };
}

function drawBoard() {
  const u = selectedUnit();
  const mine = u && u.owner === state.current && !busy();
  const shown = anim.display || state;
  const paths = pathView(u, mine);
  const orders = showOrders && !busy() && state.winner === null ? standingOrders(state, 0) : null;
  if (orders) $('orders').title = `Standing orders: ${ordersText(orders)} (-)`;
  render(ctx, shown, {
    ...anim.view(),
    visible: visibleTiles(shown, 0),
    explored: exploredTiles(shown, 0),
    viewer: 0,
    selectedId,
    reachable: mine ? reachable(state, u) : null,
    zoc: mine ? zocTiles(state, 0) : null,
    threats: showThreats && state.winner === null ? threatTiles(shown, 0) : null,
    orders,
    targets: mine ? new Set(attackTargets(state, u).map((t) => t.id)) : null,
    outlook: mine ? new Map(attackOutlooks(state, u, visibleTiles(state, 0)).map((o) => [o.id, o.kind])) : null,
    hover,
    cursor,
    flankers: mine ? flankView(u) : null,
    inspired: u && u.owner === 0 && !busy() ? new Set(inspiredUnits(state, u).map((o) => o.id)) : null,
    swaps: mine && swapPick === u.id ? new Set(swapPartners(state, u).map((o) => o.id)) : null,
    lossMarks: busy() ? null : lossMarks,
    sightMarks: busy() ? null : sightMarks(),
    tracks: busy() || state.winner !== null ? null : trackView(u),
    alarms: busy() ? null : beaconAlarms(state, 0),
    ping: pingView(),
    ghosts: busy() ? null : lastSeen(state, 0),
    ghostRange: busy() ? null : ghostRangeView(),
    ...paths,
    exposure: mine ? exposureView(u, paths) : null,
    vantage: mine ? vantageView(u) : null,
    enemyReach: reachView(u),
    strikers: strikeView(u),
    restSpot: mine ? restView(u) : null,
    coverSpot: mine ? coverView(u) : null,
    killSpot: mine ? killSpotView(u) : null,
    aimZones: busy() ? null : aimView(u, mine),
    siegeSpots: siegeView(),
    pins: pinsOf(shown, 0),
    pinHover: pinHoverView(),
    ...rallyView(),
  });
}

// Season badge in the header (hidden in games without seasons).
function updateSeason() {
  const el = $('season');
  const si = seasonInfo(state);
  el.hidden = !si;
  if (!si) return;
  const next = SEASONS.kinds[si.next];
  el.textContent = `${si.icon} ${si.name}`;
  el.dataset.season = si.id;
  el.title = `${si.name}: ${si.text}. ${next.name} in ${si.turnsLeft} turn${si.turnsLeft === 1 ? '' : 's'}.`;
}

// Unit panel line in winter for an own unit outside its territory.
function frostLine(u) {
  if (u.owner !== 0 || !frostBound(state, u)) return '';
  if (winterCamp(state, u)) return '<p class="frost">⛺ Winter camp: fortified, it doesn\'t freeze – but it doesn\'t heal outside your territory</p>';
  const loss = frostLoss(state, u);
  return `<p class="frost">❄ Winter outside your territory: no healing${loss ? `, −${loss} HP at the end of the turn` : ''} – bring it home${campSaves(state, u) ? ' or fortify it (winter camp)' : ''}</p>`;
}

// Unit panel line for a wounded own unit: what the end of the turn heals and when it is whole again.
// (Out in the winter the frost line says it instead.)
function healLine(u) {
  if (u.owner !== 0 || state.winner !== null || frostBound(state, u)) return '';
  const text = healText(healForecast(state, u));
  return text ? `<p class="heal">${text}</p>` : '';
}

// Siege planner marks: the best gate tiles around a selected enemy city (null when there is nothing to plan).
function siegeView() {
  if (busy() || state.winner !== null || !selectedCityId) return null;
  const city = state.cities.find((c) => c.id === selectedCityId);
  const plan = city && siegePlan(state, city, 0, visibleTiles(state, 0));
  return plan && plan.spots.length ? plan.spots : null;
}

// The best tile in reach for a wounded own unit to heal, as the player sees it (null when staying is as good).
function restView(u) {
  if (u.owner !== 0) return null;
  return restSpot(state, u, visibleTiles(state, 0), exploredTiles(state, 0));
}

// Unit panel line: where in reach the wounded unit would heal sooner than where it stands.
function restLine(u) {
  if (u.owner !== 0 || u.owner !== state.current || busy()) return '';
  const text = restText(state, restView(u));
  return text ? `<p class="heal">${text}</p>` : '';
}

// The tile a selected own unit has to move to for its sure kill (null when it strikes from where it stands).
function killSpotView(u) {
  const k = killView(u);
  return k && k.moved ? { q: k.q, r: k.r } : null;
}

// The wood or hill in reach where an exposed own unit would take the lightest blows next turn (null = none).
function coverView(u) {
  if (u.owner !== 0 || u.owner !== state.current || busy()) return null;
  return coverSpot(state, u, visibleTiles(state, 0), exploredTiles(state, 0));
}

// The sure kill an own unit still has this turn, as the end-of-turn forecast found it (null = none).
function killView(u) {
  if (u.owner !== 0 || u.owner !== state.current || busy()) return null;
  return wrapUpNow().killList.find((k) => k.unitId === u.id) || null;
}

// Unit panel line: the sure kill left (the tile to strike from is marked when the unit has to move first).
function killLine(u) {
  const k = killView(u);
  return k ? `<p class="kill">${esc(killLeftText(state, [k], u.id))}</p>` : '';
}

// Unit panel line: the cover spot of an exposed own unit.
function coverLine(u) {
  const text = coverText(coverView(u));
  return text ? `<p class="cover">${text} (marked tile)</p>` : '';
}

// Move tooltip / touch confirmation line for a wounded unit: healing (an own city) or frost on the target tile.
function healMoveText(u, q, r) {
  const h = healAt(state, u, q, r);
  if (h.frost) return `❄ −${h.frost} HP frost here at the end of the turn`;
  return h.heal && u.hp < UNIT_TYPES[u.type].hp ? `✚ heals +${Math.min(h.heal, UNIT_TYPES[u.type].hp - u.hp)} HP here at the end of the turn` : '';
}

// The start-of-turn banner line for a season that began this round.
function seasonNews() {
  if (!seasonStarted(state)) return [];
  const si = seasonInfo(state);
  return [`${si.icon} ${si.name} has come: ${si.text}.`];
}

function updateHud() {
  $('turn').textContent = state.turn;
  $('gold').textContent = state.gold[0];
  $('income').textContent = `+${incomeOf(state, 0)}`;
  $('cities').textContent = `${state.cities.filter((c) => c.owner === 0).length} / ${state.cities.length}`;
  updateSeason();
  $('end-turn').disabled = busy() || state.winner !== null;
  updateEndTurnButton();

  const info = $('info');
  const u = selectedUnit();
  const city = selectedCityId ? seenCity(state.cities.find((c) => c.id === selectedCityId)) : null;
  let html = '';
  if (u) {
    const t = UNIT_TYPES[u.type];
    const renameBtn = canRename(u) ? '<button data-rename class="secondary rename-btn" title="Give this hero a name of your choice" aria-label="Rename hero">✎</button>' : '';
    html += `<h3>${u.name ? `<span class="hero">${esc(u.name)}</span>${epithetOf(u) ? ` <i class="epithet">${esc(epithetOf(u).title)}</i>` : ''}${renameBtn} ` : ''}${t.name} <span class="tag" style="background:${PLAYERS[u.owner].color}">${PLAYERS[u.owner].name}</span></h3>
      <p>HP ${u.hp}/${t.hp} · Attack ${fmt(t.atk * rankMult(u) * perkAttackMult(u))} · Defense ${fmt(t.def * rankMult(u))} · Range ${rangeAt(state, u)}${hilltopAt(state, u) ? ' (⛰ hilltop)' : ''}</p>
      <p>Move ${fmt(u.movesLeft)}/${unitMove(state, u)}${u.fortified ? '' : u.hasAttacked ? (u.movesLeft > 0 ? ' · already attacked' : ' · done for this turn') : ''}${chargeReady(state, u) ? ` · <span class="charge">charge ready (+${Math.round(CHARGE.atkBonus * 100)} %)</span>` : ''}</p>
      <p>${rankLine(u)}</p>${u.owner === 0 ? `<p class="service">${esc(serviceText(state, u))}</p>` : ''}${epithetLine(u)}${perkText(u) ? `<p class="perks">Perks: ${perkText(u)}</p>` : ''}${inspireLine(u)}${screenLine(u)}${bountyLine(u)}${wantedLine(u)}${mentorLine(u)}${outlookLine(u)}${reachLine(u)}${strikeLine(u)}${healLine(u)}${restLine(u)}${coverLine(u)}${killLine(u)}${frostLine(u)}${t.desc ? `<p class="hint">${t.desc}</p>` : ''}`;
    if (u.owner === 0 && !busy() && state.current === 0 && perkChoices(u)) html += perkPanel(u);
    if (onPatrol(u) && u.owner === 0) {
      html += '<p class="order">🔁 On patrol – walks between its two posts each turn until an enemy shows up</p>';
      if (!busy()) html += '<button data-cancel-order class="secondary wide-btn">✖ End patrol</button>';
    }
    const leader = u.owner === 0 && followingId(u) !== null ? getUnit(state, followingId(u)) : null;
    if (leader) {
      const d = distance(u, leader);
      html += `<p class="order">🐾 Following the ${esc(leader.name || UNIT_TYPES[leader.type].name)} (${d <= 1 ? 'next to it' : `${d} tiles away`}) – catches up whenever it moves</p>`;
      if (!busy()) html += '<button data-cancel-order class="secondary wide-btn">✖ Stop following</button>';
    }
    const column = u.owner === 0 ? followersOf(state, u) : [];
    if (column.length) html += `<p class="order">🐾 Followed by ${column.map((f) => esc(f.name || UNIT_TYPES[f.type].name)).join(', ')}</p>`;
    // standing orders: patrol and follow side by side (one row, so the panel doesn't grow)
    if (u.owner === 0 && !busy() && state.current === 0 && state.winner === null && !onPatrol(u) && !leader) {
      const patrolBtn = '<button data-patrol class="secondary" title="Walk back and forth between here and a tile you pick, by itself each turn, until an enemy shows up (;)">🔁 Patrol</button>';
      const followBtn = column.length ? '' : '<button data-follow class="secondary" title="Keep next to a unit of yours you pick, catching up whenever it moves (\')">🐾 Follow</button>';
      if (patrolPick === u.id) {
        html += '<p class="order">🔁 Tap the far end of the patrol – a known tile at least 2 tiles away</p><button data-patrol class="secondary wide-btn">✖ Cancel patrol</button>';
      } else if (followPick === u.id) {
        html += '<p class="order">🐾 Tap the unit of yours this one should follow</p><button data-follow class="secondary wide-btn">✖ Cancel follow</button>';
      } else {
        html += `<div class="row-btns">${patrolBtn}${followBtn}</div>`;
      }
      if (patrolStatus) html += `<p class="hint">${esc(patrolStatus)}</p>`;
      if (followStatus) html += `<p class="hint">${esc(followStatus)}</p>`;
    }
    const healCity = u.owner === 0 && healTripOf(u) !== null ? state.cities.find((c) => c.id === healTripOf(u)) : null;
    if (healCity) {
      const r = planRoute(state, u, u.goto.q, u.goto.r);
      html += `<p class="order">🏥 Marching to ${esc(healCity.name)} to heal${r ? ` · ${r.turns} turn${r.turns === 1 ? '' : 's'}` : ''} – then rests there until whole</p>`;
      if (!busy()) html += '<button data-cancel-order class="secondary wide-btn">✖ Cancel trip</button>';
    }
    if (u.owner === 0 && !busy() && state.current === 0 && !u.goto && !u.explore) {
      const trip = healTrip(state, u);
      if (trip) html += `<button data-heal-trip class="secondary wide-btn" title="March to the city of yours where this unit gets whole soonest and rest there until healed; an enemy in sight stops the march (+)">🏥 Go heal <small>${esc(healTripText(state, trip))}</small></button>`;
    }
    if (u.goto && u.owner === 0 && !onPatrol(u) && !leader && followingId(u) === null && !healCity) {
      const r = planRoute(state, u, u.goto.q, u.goto.r);
      html += `<p class="order">➜ Marching to a target${r ? ` · ${r.turns} turn${r.turns === 1 ? '' : 's'}` : ''}${u.goto.hold ? ' – then digs in there' : ''}</p>`;
      if (!busy()) {
        const hold = state.current === 0 && state.winner === null && plainMarch(u)
          ? `<button data-hold class="secondary${u.goto.hold ? ' on' : ''}" aria-pressed="${!!u.goto.hold}" title="${u.goto.hold ? 'Arrive without fortifying' : 'On arrival the unit fortifies there at the start of your next turn and Tab skips it'}">⛨ ${u.goto.hold ? 'Digs in ✓' : 'Dig in on arrival'}</button>` : '';
        html += hold ? `<div class="row-btns">${hold}<button data-cancel-order class="secondary">✖ Cancel</button></div>` : '<button data-cancel-order class="secondary wide-btn">✖ Cancel order</button>';
      }
    }
    if (u.explore && u.owner === 0) {
      html += '<p class="order">🧭 Exploring the fog – walks on by itself each turn</p>';
      if (!busy()) html += '<button data-cancel-order class="secondary wide-btn">✖ Stop exploring</button>';
    }
    if (u.owner === 0 && !busy() && canExplore(state, u)) {
      html += '<button data-explore class="secondary wide-btn" title="Walk into the fog by itself each turn until nothing is left or an enemy shows up (X)">🧭 Explore</button>';
    }
    if (u.owner === 0 && !busy() && pillageKind(state, u) === 'beacon') {
      html += `<button data-pillage class="secondary wide-btn" title="Burn down this enemy beacon: +${BEACON.razeGold} gold, the enemy no longer sees this land from it; ends the unit's turn (P)">🔥 Burn beacon (+${BEACON.razeGold} gold)</button>`;
    } else if (u.owner === 0 && !busy() && pillageKind(state, u) === 'stockade') {
      html += `<button data-pillage class="secondary wide-btn" title="Burn down this enemy stockade: +${STOCKADE.razeGold} gold, its defenders lose the shelter; ends the unit's turn (P)">🔥 Burn stockade (+${STOCKADE.razeGold} gold)</button>`;
    } else if (u.owner === 0 && !busy() && pillageKind(state, u) === 'farm') {
      html += `<button data-pillage class="secondary wide-btn" title="Burn this enemy farm: +${PILLAGE.farmGold} gold, the fields are gone for good and the city next to it grows slower; ends the unit's turn (P)">🔥 Burn farm (+${PILLAGE.farmGold} gold)</button>`;
    } else if (u.owner === 0 && !busy() && canPillage(state, u)) {
      html += `<button data-pillage class="secondary wide-btn" title="Plunder this enemy resource: +${PILLAGE.gold} gold, it gives its owner nothing for ${PILLAGE.turns} turns; ends the unit's turn (P)">🔥 Pillage (+${PILLAGE.gold} gold)</button>`;
    }
    if (u.owner === 0 && !busy() && canRepair(state, u, { affordable: false })) {
      const ok = canRepair(state, u);
      html += `<button data-repair class="secondary wide-btn" ${ok ? '' : 'disabled'} title="Rebuild this pillaged resource of yours: it works again right away; costs ${REPAIR.gold} gold and ends the unit's turn (R)">🔧 Repair (${REPAIR.gold} gold)</button>`;
    }
    if (u.owner === 0 && !busy() && canBuildRoad(state, u, { affordable: false })) {
      const ok = canBuildRoad(state, u);
      html += `<button data-road class="secondary wide-btn" ${ok ? '' : 'disabled'} title="Lay a road on this tile of your territory: moving between road tiles costs ½; costs ${ROADWORK.gold} gold and ends the unit's turn (B)">🛤 Build road (${ROADWORK.gold} gold)</button>`;
    }
    if (u.owner === 0 && !busy() && canFell(state, u)) {
      html += `<button data-fell class="secondary wide-btn" title="Fell this forest of your territory for timber: +${TIMBER.gold} gold, but the tile becomes plains – no forest cover, no shelter from cavalry charges – until saplings grow there again; ends the unit's turn (H)">🪓 Fell forest (+${TIMBER.gold} gold)</button>`;
    }
    if (u.owner === 0 && !busy() && canPlant(state, u, { affordable: false })) {
      const ok = canPlant(state, u);
      html += `<button data-plant class="secondary wide-btn" ${ok ? '' : 'disabled'} title="Plant saplings on these plains of your territory: in ${PLANTING.rounds} rounds they grow into a forest (cover for defenders, timber to fell later); costs ${PLANTING.gold} gold and ends the unit's turn (N)">🌱 Plant forest (${PLANTING.gold} gold)</button>`;
    }
    if (u.owner === 0 && !busy() && canFarm(state, u, { affordable: false })) {
      const ok = canFarm(state, u);
      const by = farmCities(state, tileAt(state, u.q, u.r), 0).map((c) => c.name).join(' and ');
      html += `<button data-farm class="secondary wide-btn" ${ok ? '' : 'disabled'} title="Lay out a farm on these plains next to ${by}: each working farm (up to ${FARMS.perCity} per city) adds +1 to the city's growth every turn; an enemy standing on it tramples the crop; costs ${FARMS.gold} gold and ends the unit's turn (K)">🌾 Build farm (${FARMS.gold} gold)</button>`;
    }
    if (u.owner === 0 && !busy() && canStockade(state, u, { affordable: false })) {
      const ok = canStockade(state, u);
      html += `<button data-stockade class="secondary wide-btn" ${ok ? '' : 'disabled'} title="Raise a palisade on this tile of your territory: your units standing here defend +${Math.round(STOCKADE.defBonus * 100)} % and can't be charged (catapults ignore it); it serves whoever holds the land, and an enemy raider can burn it; costs ${STOCKADE.gold} gold and ends the unit's turn (O)">🪵 Raise stockade (${STOCKADE.gold} gold)</button>`;
    }
    if (u.owner === 0 && !busy() && canBeacon(state, u, { affordable: false })) {
      const ok = canBeacon(state, u);
      const sight = beaconSight(tileAt(state, u.q, u.r));
      const fresh = beaconReveals(state, u).size;
      const reveal = state.fog ? ` – it watches ${fresh ? `${fresh} tile${fresh === 1 ? '' : 's'} no city or beacon of yours sees` : 'nothing your cities and beacons don\'t already see'}` : '';
      html += `<button data-beacon class="secondary wide-btn" ${ok ? '' : 'disabled'} title="Light a watch fire on this tile of your territory: you see ${sight} tiles around it with nobody standing here${reveal}; it serves whoever holds the land, and an enemy raider can burn it; costs ${BEACON.gold} gold and ends the unit's turn (J)">🏮 Light beacon (${BEACON.gold} gold)</button>`;
    }
    if (u.raided && u.movesLeft > 0) {
      html += `<p class="march">🏇 Hit and run: ${fmt(u.movesLeft)} move left to pull back – no second attack, no foreign city</p>`;
    }
    if (u.owner === 0 && unitSummary(state, u).pursuit) {
      html += '<p class="march">➜ Pursuit: click the freed tile to advance there for free – or stay where you are</p>';
    }
    if (u.marched) html += `<p class="march">🥾 Forced march: +${FORCED_MARCH.bonus} move, no attack and no healing this turn</p>`;
    if (u.owner === 0 && !busy() && canForceMarch(state, u)) {
      const extra = marchReach(state, u).size - reachable(state, u).size;
      html += `<button data-march class="secondary wide-btn" title="Push on: +${FORCED_MARCH.bonus} move this turn for ${FORCED_MARCH.hpCost} HP; the unit can't attack and won't heal this turn${extra > 0 ? ` (${extra} more tile${extra === 1 ? '' : 's'} in reach)` : ''} (M)">🥾 Forced march <small>+${FORCED_MARCH.bonus} move · −${FORCED_MARCH.hpCost} HP · no attack</small></button>`;
    }
    if (u.overwatch) {
      html += `<p class="fortified">🎯 Taking aim: shoots the first ${u.owner === 0 ? 'enemy' : 'unit of yours'} that moves within ${rangeAt(state, u)} tiles before ${u.owner === 0 ? 'your' : 'its'} next turn – no counterattack</p>`;
    }
    if (u.owner === 0 && !busy() && OVERWATCH.types.includes(u.type) && !u.overwatch && state.current === 0 && state.winner === null) {
      const why = aimProblem(state, u);
      html += `<button data-aim class="secondary wide-btn" ${why ? `disabled title="Can't take aim: ${why}"` : `title="Give up this turn to aim: the first enemy that moves within ${rangeAt(state, u)} tiles before your next turn takes a normal attack from here, without a counterattack (never below ${OVERWATCH.minHp} HP); ends the unit's turn (Y)"`}>🎯 Take aim</button>`;
    }
    if (u.fortified) html += `<p class="fortified">⛨ Fortified: +${Math.round(FORTIFY.defBonus * 100)} % defense until it moves or attacks</p>`;
    if (u.sentry && u.owner === 0) {
      html += `<p class="sentry">${SENTRY_TEXT[u.sentry]}</p>`;
      if (!busy()) html += '<button data-cancel-order class="secondary wide-btn">✖ Wake up</button>';
    }
    if (u.skip && u.owner === 0) {
      html += '<p class="sentry">💤 Skipped this turn – Tab and the end-turn reminder pass it by; it is back next turn</p>';
      if (!busy()) html += '<button data-skip class="secondary wide-btn" title="Take the unit back into Tab and the end-turn reminder (Backspace)">✖ Don\'t skip</button>';
    } else if (u.owner === 0 && !busy() && canSkip(state, u)) {
      html += '<button data-skip class="secondary wide-btn" title="Leave the unit be for the rest of this turn: Tab and the end-turn reminder pass it by, next turn it is back (Backspace)">💤 Skip this turn</button>';
    }
    if (u.owner === 0 && !busy() && canSentry(state, u)) {
      const heal = u.hp < UNIT_TYPES[u.type].hp;
      html += `<button data-sentry class="secondary wide-btn" title="${heal ? 'Rest here until fully healed' : 'Keep watch here'}; Tab skips the unit until an enemy comes within ${SENTRY.radius} tiles (W)">👁 ${heal ? 'Rest until healed' : 'Sentry'}</button>`;
    }
    if (u.owner === 0 && !busy() && canDigIn(state, u)) {
      html += `<button data-fortify class="secondary wide-btn" title="It has already acted, so it can't fortify now: it digs in here at the start of your next turn (+${Math.round(FORTIFY.defBonus * 100)} % defense) and Tab skips it until then; any order cancels it (F)">⛨ Dig in next turn</button>`;
    }
    if (u.owner === 0 && !busy() && canFortify(state, u)) {
      html += `<button data-fortify class="secondary wide-btn" title="Dig in: +${Math.round(FORTIFY.defBonus * 100)} % defense, ends the unit's turn${campSaves(state, u) ? '; in winter a fortified unit doesn\'t freeze (winter camp)' : ''} (F)">⛨ Fortify${campSaves(state, u) ? ' <small>⛺ winter camp</small>' : ''}</button>`;
    }
    if (u.owner === 0 && !busy() && state.current === 0) {
      const partners = swapPartners(state, u);
      if (swapPick === u.id) {
        html += '<p class="order">⇄ Tap a unit with a blue ring to swap places</p><button data-swap class="secondary wide-btn">✖ Cancel swap</button>';
      } else if (partners.length) {
        html += `<button data-swap class="secondary wide-btn" title="Trade tiles with a neighbouring unit of yours – both use one step (S)">⇄ Swap places${partners.length === 1 ? ` with ${UNIT_TYPES[partners[0].type].name}` : ''}</button>`;
      }
    }
    const ups = u.owner === 0 && !busy() ? upgradeOptions(state, u) : [];
    if (ups.length) {
      html += '<h4>Upgrade</h4><div class="buy">';
      for (const o of ups) {
        const nt = UNIT_TYPES[o.type];
        html += `<button data-upgrade="${o.type}" class="secondary" ${o.affordable ? '' : 'disabled'} title="Keeps rank and HP share, ends the unit's turn"><span>⇧ ${nt.name}</span><small>${o.cost} gold</small><small class="desc">HP ${nt.hp} · Attack ${nt.atk} · Defense ${nt.def} · Move ${nt.move}${nt.range > 1 ? ` · Range ${nt.range}` : ''}</small></button>`;
      }
      html += '</div>';
    }
    if (u.owner === 0 && !busy() && canDisband(state, u)) {
      const refund = disbandRefund(state, u);
      const gain = refund ? ` (+${refund} gold)` : '';
      html += disbandArmed === u.id
        ? `<button data-disband class="wide-btn disband armed" title="Press again to dismiss the unit for good (D)">✖ Really disband?${gain}</button>`
        : `<button data-disband class="secondary wide-btn disband" title="${refund ? `Dismiss the unit; in your city it returns ${refund} gold` : 'Dismiss the unit (no gold outside your cities)'} (D)">✖ Disband${gain}</button>`;
    }
  }
  if (city) {
    const owner = city.owner === null ? 'neutral' : PLAYERS[city.owner].name;
    const ci = cityInfo(state, city);
    html += `<h3>${city.name}</h3><p>Owner: ${owner}${city.capital ? ' · capital' : ''}</p>
      <p>Income +${ci.income} gold/turn · Garrison defense +${ci.defensePct} % · Healing +${ci.heal}</p>
      <p class="growth">${sizeText(city)}</p>`;
    if (city.remembered) html += `<p class="hint remembered">🕰 Out of sight – ${rememberedText(city)}</p>`;
    if (city.owner === 0 && state.current === 0 && !busy()) {
      const gate = openGateText(state, wrapUpNow().openList, city.id, wrapUpNow().spareList);
      if (gate) html += `<p class="open-gate">${gate}</p>`;
    }
    if (city.owner === 0 && unrestText(state, city)) html += `<p class="unrest">✊ ${unrestText(state, city)}</p>`;
    if (breachText(city)) html += `<p class="breach">🧱 ${breachText(city)}</p>`;
    if (city.owner === 0 && state.current === 0 && !busy() && wallRepairCost(city)) html += repairButton(city);
    if (siegeShown(city)) html += `<p class="siege">⛓ ${siegeText(state, city)}</p>`;
    const plan = siegePlanText(siegePlan(state, city, 0, visibleTiles(state, 0)));
    if (plan) html += `<p class="siege-plan">⛓ ${plan}</p>`;
    if (city.owner === 0) html += `<p class="trade ${tradeRoute(state, city)}">🛤 ${tradeText(state, city)}</p>`;
    if (city.owner === 0 && harvestGold(state, city)) html += `<p class="harvest">🍂 Autumn harvest: +${harvestGold(state, city)} gold</p>`;
    if (city.owner === 0 && (state.current !== 0 || busy())) html += `<p class="focus">${focusText(city)}</p>`;
    if (city.owner === 0 && city.order && (state.current !== 0 || busy())) html += `<p class="order recruit-order">⏳ ${recruitOrderText(state, city)}</p>`;
    if (city.owner === 0 && city.buildOrder && (state.current !== 0 || busy())) html += `<p class="order build-order">🏗 ${buildOrderText(state, city)}</p>`;
    const res = cityResources(state, city).filter((t) => exploredTiles(state, 0).has(key(t.q, t.r)));
    if (res.length) html += `<p class="resource">Resources: ${res.map((t) => RESOURCES[t.resource].name + (isPillaged(state, t) ? ` (🔥 pillaged, ${pillageTurnsLeft(state, t)} more)` : '')).join(', ')}</p>`;
    const built = (city.buildings || []).map((b) => `<span class="building">${BUILDINGS[b].symbol} ${BUILDINGS[b].name}</span>`);
    if (built.length) html += `<p>${built.join(' ')}</p>`;
    if (city.owner === 0 && state.current === 0 && !busy()) {
      const blocked = !!unitAt(state, city.q, city.r);
      const pick = suggestRecruit(state, 0, city);
      html += '<h4>Recruit</h4><div class="buy">';
      for (const [type, t] of Object.entries(UNIT_TYPES)) {
        const cost = unitCost(state, city, type);
        const star = pick && pick.type === type;
        const label = `<span><kbd class="hotkey">${recruitKey(type)}</kbd> ${t.name}${star ? ' <b class="star">★</b>' : ''}</span>`;
        if (blocked || state.gold[0] < cost) {
          // can't recruit now: the button orders the unit for the start of a later turn instead
          const ordered = city.order === type;
          const tip = `${t.desc ? `${t.desc} · ` : ''}${ordered ? 'Ordered – press again to cancel the order'
            : `${blocked ? 'The city is occupied' : 'Not enough gold'} – order it: it is bought at the start of your turn once there is gold and room`} (key ${recruitKey(type)})`;
          html += `<button data-order="${type}" class="order-btn${ordered ? ' ordered' : ''}${star ? ' suggested' : ''}" aria-pressed="${ordered}" title="${tip}">${label} <small>${cost} gold · ⏳ ${ordered ? 'ordered' : 'order'}</small></button>`;
        } else {
          html += `<button data-buy="${type}" ${star ? ' class="suggested"' : ''} title="${t.desc ? `${t.desc} · ` : ''}key ${recruitKey(type)}">${label} <small>${cost} gold</small></button>`;
        }
      }
      html += '</div>';
      if (city.order) html += `<p class="order recruit-order">⏳ ${recruitOrderText(state, city)}</p><button data-order-cancel class="secondary wide-btn">✖ Cancel order</button>`;
      if (pick) html += `<p class="hint suggest">★ Suggested: ${UNIT_TYPES[pick.type].name} – ${pick.reason}. <kbd class="hotkey">=</kbd> recruits it.</p>`;
      if (blocked) html += '<p class="hint">The city is occupied – move the unit out first, or ⏳ order a unit for a later turn.</p>';
      html += levyButton(city);
      html += focusPanel(city);
      html += rallyPanel(city);
      const todo = Object.entries(BUILDINGS).filter(([b]) => !hasBuilding(city, b));
      if (todo.length) {
        const bPick = suggestBuilding(state, 0, city);
        html += '<h4>Build</h4><div class="buy">';
        for (const [b, info] of todo) {
          const bc = buildingCost(state, 0, b);
          const star = bPick && bPick.building === b;
          const name = `<span>${info.symbol} ${info.name}${star ? ' <b class="star">★</b>' : ''}</span>`;
          if (state.gold[0] < bc) {
            // can't afford it now: the button saves up for it instead – it goes up at the start of a later turn
            const saving = city.buildOrder === b;
            const tip = saving ? 'Saving up for it – press again to stop' : 'Not enough gold – save up for it: it is built at the start of your turn once the treasury holds its cost';
            html += `<button data-build-order="${b}" class="order-btn${saving ? ' ordered' : ''}${star ? ' suggested' : ''}" aria-pressed="${saving}" title="${tip}">${name}<small>${bc} gold · 🏗 ${saving ? 'saving up' : 'save up'}</small><small class="desc">${info.desc}</small></button>`;
          } else {
            html += `<button data-build="${b}" class="secondary${star ? ' suggested' : ''}">${name}<small>${bc} gold</small><small class="desc">${info.desc}</small></button>`;
          }
        }
        html += '</div>';
        if (city.buildOrder) html += `<p class="order build-order">🏗 ${buildOrderText(state, city)}</p><button data-build-order-cancel class="secondary wide-btn">✖ Stop saving up</button>`;
        if (bPick) html += `<p class="hint suggest build-suggest">★ Suggested: ${BUILDINGS[bPick.building].name} – leaves ${state.gold[0] - bPick.cost} gold for recruits. <kbd class="hotkey">*</kbd> builds it.</p>`;
      }
    }
  }
  if (!u && !city && hover && !exploredTiles(state, 0).has(key(hover.q, hover.r))) {
    html = '<p>Unexplored territory</p>';
  } else if (!u && !city && hover && tileAt(state, hover.q, hover.r)) {
    const tile = tileAt(state, hover.q, hover.r);
    const t = TERRAIN[tile.terrain];
    const road = tile.road ? ` · ${tile.roadBuilt ? 'built road' : 'road'} (move cost ½ along roads)` : '';
    const river = !(tile.rivers && tile.rivers.length) ? ''
      : riverCrossCost(state) === 0 ? ' · frozen river (free to cross, no defense bonus)'
        : ` · river (crossing +${riverCrossCost(state)} move${riverCrossCost(state) > RIVER.crossCost ? ' – swollen by the thaw' : ''}, defender +${Math.round(RIVER.defBonus * 100)} %)`;
    const high = HIGH_GROUND.terrain.includes(tile.terrain) ? ` · high ground (attack +${Math.round(HIGH_GROUND.atkBonus * 100)} % against units below)` : '';
    const noCharge = CHARGE.blockedBy.includes(tile.terrain) ? ' · no cavalry charge' : '';
    const hilltop = HILLTOP.terrain.includes(tile.terrain) ? ` · hilltop (archers and catapults here shoot ${HILLTOP.bonus} tile farther)` : '';
    const ambush = AMBUSH.from.includes(tile.terrain) ? ` · ambush (warriors and spearmen here attack units in the open +${Math.round(AMBUSH.atkBonus * 100)} %)` : '';
    const tangle = TANGLE.terrain.includes(tile.terrain) && !cityAt(state, tile.q, tile.r) ? ' · tangle (horsemen here get no terrain defense)' : '';
    const cover = givesCover(tile) ? ` · cover (+${Math.round(COVER.defBonus * 100)} % defense against archers and catapults)` : '';
    const felled = tile.sapling !== undefined
      ? ` · saplings (a forest in ${saplingRoundsLeft(state, tile)} round${saplingRoundsLeft(state, tile) === 1 ? '' : 's'})`
      : tile.felled ? ' · felled forest (stumps)' : tile.planted ? ' · planted forest' : '';
    const farm = tile.farm ? ' · farm (the city next to it grows faster)' : '';
    const stockade = tile.stockade ? ` · stockade (units of the land's owner defend +${Math.round(STOCKADE.defBonus * 100)} %, no charge)` : '';
    const alarm = tile.beacon ? beaconAlarms(state, 0).find((a) => a.q === tile.q && a.r === tile.r) : null;
    const beacon = !tile.beacon ? ''
      : ` · beacon (the land's owner sees ${beaconSight(tile)} tiles around)${alarm ? ` – 🏮 alarm: ${alarm.enemies.length === 1 ? 'an enemy' : `${alarm.enemies.length} enemies`} in sight` : ''}`;
    html = `<p>${t.name}${felled}${farm}${stockade}${beacon}${t.passable ? ` · move ${t.cost} · defense +${Math.round(t.defBonus * 100)} %` : ' · impassable'}${high}${hilltop}${noCharge}${ambush}${tangle}${cover}${road}${river}</p>`;
    if (tile.terrain && t.passable && zocTiles(state, 0).has(key(hover.q, hover.r))) {
      html += '<p class="hint">Enemy zone of control – a unit that steps here must stop</p>';
    }
    if (tile.resource) html += `<p class="resource">${RESOURCES[tile.resource].name}: ${RESOURCES[tile.resource].desc}</p>`;
    if (tile.resource && isPillaged(state, tile)) {
      const n = pillageTurnsLeft(state, tile);
      html += `<p class="pillaged">🔥 Pillaged – out of use, works again in ${n} round${n === 1 ? '' : 's'}${territoryOwner(state, hover.q, hover.r) === 0 ? ` (a unit of yours standing here can repair it for ${REPAIR.gold} gold)` : ''}</p>`;
    }
    if (ruinBelieved(state, hover.q, hover.r, 0)) html += `<p class="resource ruin">Ancient ruins: ${RUINS.desc}</p>`;
    const realm = seenTerritoryOwner(state, 0, hover.q, hover.r);
    if (realm !== undefined) {
      const whose = realm === null ? 'neutral territory' : realm === 0 ? 'your territory' : `${PLAYERS[realm].name} territory`;
      html += `<p class="hint">${whose[0].toUpperCase()}${whose.slice(1)} – units resting here heal +${TERRITORY.healIdle} (elsewhere +${ECONOMY.healIdle})</p>`;
    }
    if (seasonInfo(state) && seasonInfo(state).frost && realm !== 0 && t.passable) html += '<p class="frost">❄ Winter: your units here don\'t heal and lose 1 HP each turn (fortified ones are in a winter camp and don\'t freeze)</p>';
    const hc = seenCity(cityAt(state, hover.q, hover.r));
    if (hc) {
      const ci = cityInfo(state, hc);
      const memo = hc.remembered ? `<p class="hint remembered">🕰 Out of sight – ${rememberedText(hc)}</p>` : '';
      html = `<h3>${hc.name}</h3><p>Income +${ci.income} gold/turn · Garrison defense +${ci.defensePct} % · ${sizeText(hc)}</p>${memo}` + html;
    }
  }
  const ghost = !u && !city && hover && lastSeenAt(state, 0, hover.q, hover.r);
  if (ghost) html += `<p class="hint ghost">${lastSeenText(state, ghost)}</p><p class="hint ghost">${esc(ghostRangeText(ghostRange(state, ghost, 0)))}</p>`;
  if (pending && u) {
    const target = seenUnitAt(pending.q, pending.r);
    if (target && target.owner !== u.owner) {
      const pr = previewAttack(state, u, target);
      html += `<p class="confirm">${attackLabel(u, target, pr)}: −${pr.damage}${pr.kills ? ' (destroys)' : ''}, counter −${pr.counter} – ${OUTLOOK.kinds[attackOutlook(state, u, target)].name}.<br>Tap the target again to confirm.</p>`;
      html += breakdownHtml(u, target);
    } else {
      const far = !reachable(state, u).has(key(pending.q, pending.r)) && planRoute(state, u, pending.q, pending.r);
      html += far
        ? `<p class="confirm">Tap the target again to send the unit there (${far.turns} turns).</p>`
        : `<p class="confirm">${aimMoveText(u, pending.q, pending.r) ? `${aimMoveText(u, pending.q, pending.r)}.<br>` : ''}${vantageMoveText(u, pending.q, pending.r) ? `${vantageMoveText(u, pending.q, pending.r)}.<br>` : ''}${exposureText(exposureAt(u, pending.q, pending.r))}.${healMoveText(u, pending.q, pending.r) ? `<br>${healMoveText(u, pending.q, pending.r)}.` : ''}<br>Tap the target again to confirm the move.</p>`;
    }
  }
  if (!html) {
    const diff = DIFFICULTY[state.difficulty] || DIFFICULTY.normal;
    html = `<p class="hint">Click your unit (blue) or a city.</p>
      <p class="hint">Map ${state.seed} · Difficulty: ${diff.name}${state.fog ? '' : ' · no fog'}${state.happenings ? '' : ' · no random events'}${state.seasons ? '' : ' · no seasons'}</p>
      ${state.factions && state.factions[0] ? `<p class="hint">You: ${factionOf(state, 0).name} · AI: ${factionOf(state, 1).name}</p>` : ''}
      ${dailyOf(state, dailyDay()) ? `<p class="hint daily-hint">📅 Daily challenge of ${dailyDate(dailyOf(state, dailyDay()))}</p>` : ''}
      ${state.rival ? `<p class="hint rival-hint">🥊 To beat: your friend's ${esc(rivalText(state.rival))}</p>` : ''}`;
  }
  if (pinMode) html = pinPanel();
  updatePinButton();
  if (undoStack.length && !busy() && state.winner === null && !pinMode) {
    html += '<button data-undo class="secondary undo-btn" title="Undo last move (Z)">↶ Undo move</button>';
  }
  info.innerHTML = html;

  $('log').innerHTML = logFor(state, 0).slice(-8).reverse()
    .map((l) => {
      const attrs = l.hidden ? ' class="hidden-act"'
        : l.q !== undefined ? ` class="placed" data-q="${l.q}" data-r="${l.r}" title="Show where it happened"` : '';
      return `<li${attrs}><b>${l.turn}.</b> ${esc(l.msg)}</li>`;
    }).join('');

  const banner = $('banner');
  // end-of-game jingle: once, after the last turn's animation finishes
  if (state.winner === null) lastWinner = null;
  else if (lastWinner === null && !busy()) {
    lastWinner = state.winner;
    sound.play(state.winner === 0 ? 'victory' : 'defeat');
    noteRecord();
  }
  if (state.winner !== null) {
    banner.hidden = false;
    const result = recordResult && recordResult.game === gameKey(state) ? recordResult : null;
    const medalText = medalResult && medalResult.game === gameKey(state) ? medalBannerText(medalResult.fresh) : '';
    const streakText = careerResult && careerResult.game === gameKey(state) ? careerResult.banner : '';
    $('banner-text').textContent = (state.winner === 0
      ? `Victory in turn ${state.turn}! You captured the enemy cities.`
      : `Defeat in turn ${state.turn}. The AI captured your cities.`) + ` 🏅 ${recordBannerText(gameScore(state, 0), result)}` + (medalText ? ` ${medalText}` : '') + (streakText ? ` ${streakText}` : '')
      + (rivalOutcome(state) ? ` ${rivalLine(rivalOutcome(state))}` : '');
    if (!statsShownForEnd) { $('stats-panel').open = true; statsShownForEnd = true; }
  } else {
    banner.hidden = true;
    statsShownForEnd = false;
  }
  updateStats();
  updateArmy();
  updateCities();
  updateIntel();
  updateAdvisor();
  updateTreasury();
  updateMapKey();
}

// ---------- map pins ----------
// Pin mode (📌 / .): every tap on the map places the chosen pin, changes a pin of another kind or takes
// a pin of the same kind away. The info panel turns into the pin panel: the kinds, the list (⌖ shows
// where a pin is), "Take all away" and "Done".
function pinPanel() {
  const pins = pinsOf(state, 0);
  const kinds = Object.entries(PINS.kinds).map(([id, k]) => `<button data-pin-kind="${id}" class="secondary pin-kind" aria-pressed="${pinMode === id}" title="${k.name} pin – ${k.desc}" style="--pin:${k.color}">${k.icon} ${k.name}</button>`).join('');
  const list = pins.map((p) => `<li><button data-pin-go="${p.q},${p.r}" class="link-btn" title="Show where it is">⌖ ${esc(pinLabel(state, 0, p))}</button></li>`).join('');
  return `<h3>📌 Map pins <small>${pins.length} of ${PINS.max}</small></h3>
    <p class="hint">Tap a tile you know to place the chosen pin; tap it again to take it away, or with another pin chosen to change it. Only you see your pins.</p>
    <div class="pin-kinds">${kinds}</div>
    ${pinStatus ? `<p class="confirm">${esc(pinStatus)}</p>` : ''}
    ${list ? `<ul class="pin-list">${list}</ul>` : '<p class="hint">No pins yet.</p>'}
    <div class="pin-actions">${pins.length ? '<button data-pin-clear class="secondary">Take all away</button>' : ''}<button data-pin-done class="secondary">✖ Done</button></div>`;
}

// The 📌 header button and the slim bar above the map (on a phone the pin panel is far below the map).
function updatePinButton() {
  $('pins').setAttribute('aria-pressed', String(!!pinMode));
  $('pin-bar').hidden = !pinMode;
  if (!pinMode) return;
  const kind = PINS.kinds[pinMode];
  $('pin-bar-text').textContent = pinStatus || `📌 Tap a tile you know to place a ${kind.icon} ${kind.name} pin (${pinsOf(state, 0).length} of ${PINS.max}) – the pin panel has the other kinds.`;
}

function togglePins() {
  pinMode = pinMode ? null : pinChoice;
  pinStatus = '';
  rallyPick = null;
  swapPick = null; patrolPick = null; followPick = null;
  pending = null;
  updatePinButton();
  sound.play('click');
  draw();
}

function pinTap(q, r, kind) {
  const result = placePin(state, 0, q, r, kind);
  pinStatus = pinText(result, state, 0);
  if (result.done) { sound.play(result.done === 'removed' ? 'click' : 'fortify'); save(); }
  draw();
}

// Rally point part of the own city panel.
function rallyPanel(city) {
  let html = '<h4>Rally point</h4>';
  if (rallyPick === city.id) {
    html += '<p class="confirm">🚩 Click the tile where new units from this city should march. Click elsewhere or press Esc to cancel.</p>';
    return `${html}<button data-rally-cancel class="secondary wide-btn">✖ Cancel</button>`;
  }
  if (city.rally) {
    const path = rallyPath(state, city, city.rally.q, city.rally.r);
    const n = path ? path.length - 1 : 0;
    html += `<p class="order">🚩 New units march to the flag ${n} tile${n === 1 ? '' : 's'} away by themselves</p>`;
    return `${html}<div class="row-btns"><button data-rally class="secondary" title="Pick another tile (G)">🚩 Move flag</button><button data-rally-clear class="secondary">✖ Remove</button></div>`;
  }
  html += '<p class="hint">Set a flag and every unit recruited here walks there on its own.</p>';
  return `${html}<button data-rally class="secondary wide-btn" title="Pick a tile on the map (G)">🚩 Set rally point</button>`;
}

// Masons: mend a breach in the walls at once for gold (disabled with the reason when not possible).
function repairButton(city) {
  const why = wallRepairProblem(state, city);
  const cost = wallRepairCost(city);
  const tip = why ? `Can't mend the walls: ${why}` : 'The walls defend and shoot again this very turn';
  return `<button data-repair-walls class="secondary wide-btn repair-walls" ${why ? 'disabled' : ''} title="${esc(tip)}">🔨 Mend the walls now <small>${cost} gold</small></button>`
    + (why && why !== `${cost} gold needed` ? `<p class="hint repair-why">Masons: ${esc(why)}.</p>` : '');
}

// Levy: a free warrior for a size of the city (L). Disabled with the reason when not possible.
function levyButton(city) {
  if ((city.size || 1) < LEVY.minSize) return ''; // a small city can't levy – no need to show it
  const why = levyProblem(state, city);
  const name = UNIT_TYPES[LEVY.type].name;
  const tip = why ? `Can't levy: ${why}` : `A free ${name} now – the city drops to size ${Math.max(1, city.size - LEVY.sizeCost)} and starts growing anew (L)`;
  return `<button data-levy class="secondary wide-btn levy" ${why ? 'disabled' : ''} title="${tip}">⚑ Levy ${name} <small>free · −${LEVY.sizeCost} size</small></button>`
    + (why === 'the city is in unrest' ? `<p class="hint levy-why">Levy: ${why}.</p>` : '');
}

// Levies a warrior in the selected own city (panel button / L).
function levySelected() {
  if (busy() || !selectedCityId || state.current !== 0) return;
  if (levy(state, selectedCityId)) { undoStack = []; sound.play('recruit'); afterAction(); }
}

// City focus: one button per kind, the current one pressed (C cycles through them).
function focusPanel(city) {
  const now = focusOf(city);
  let html = '<h4>Focus</h4><div class="focus-btns">';
  for (const [id, f] of Object.entries(FOCUS.kinds)) {
    html += `<button data-focus="${id}" class="secondary${id === now ? ' on' : ''}" aria-pressed="${id === now}" title="${f.name}: ${f.desc} (C)">${f.icon} ${f.name}</button>`;
  }
  return `${html}</div><p class="hint focus">${focusText(city)}</p>`;
}

// Sets the selected own city's focus (panel button), or with no id moves on to the next kind (C).
function focusSelected(id = null) {
  const city = state.cities.find((c) => c.id === selectedCityId);
  if (!city || city.owner !== 0 || state.current !== 0 || busy()) return;
  const ids = Object.keys(FOCUS.kinds);
  const next = id || ids[(ids.indexOf(focusOf(city)) + 1) % ids.length];
  if (setFocus(state, city.id, next)) { undoStack = []; drainEvents(state); sound.play('click'); save(); }
  draw();
}

// Starts picking the rally point of the selected own city (G / panel button); pressing again cancels.
function startRallyPick() {
  if (busy() || state.winner !== null || state.current !== 0) return;
  const city = state.cities.find((c) => c.id === selectedCityId);
  if (!city || city.owner !== 0) return;
  rallyPick = rallyPick === city.id ? null : city.id;
  swapPick = null; patrolPick = null; followPick = null;
  pending = null;
  sound.play('click');
  draw();
}

// Starts picking a neighbour to swap places with (S / panel button). With a single partner it swaps at
// once; pressing again cancels the picking.
function startSwapPick() {
  if (busy() || state.winner !== null || state.current !== 0) return;
  const u = selectedUnit();
  if (swapPick !== null) { swapPick = null; patrolPick = null; followPick = null; draw(); return; }
  if (!u || u.owner !== 0) return;
  const partners = swapPartners(state, u);
  if (!partners.length) return;
  rallyPick = null;
  pending = null;
  if (partners.length === 1) { doSwap(u.id, partners[0].id); return; }
  swapPick = u.id;
  sound.play('click');
  draw();
}

// Swaps two own units; undoable like a move. The selection stays on the unit that asked for the swap.
function doSwap(unitId, otherId) {
  const before = cloneState(state);
  if (!swapUnits(state, unitId, otherId)) { draw(); return; }
  moveFollowers(state, unitId);
  moveFollowers(state, otherId);
  if (isUndoableMove(before, state, state.events, 0)) undoStack.push(cloneState(before));
  else undoStack = [];
  const u = getUnit(state, unitId);
  const c = cityAt(state, u.q, u.r);
  selectedCityId = c ? c.id : null;
  afterAction(before);
}

let armyKey = '';

// Tooltip of a wounded unit's HP in the army list: how long resting where it stands takes.
function healInTitle(turns) {
  if (turns === null) return 'It doesn\'t heal soon where it stands – bring it home';
  return turns === 1 ? 'Fully healed after this turn if it rests there' : `Fully healed in ${turns} turns if it rests there`;
}

// Army panel: every own unit with its status and place; a click selects it. The summary line shows the
// counts even while the panel is closed. Redrawn only on change (updateHud runs on every mouse move).
function updateArmy() {
  const { rows, counts, recovery } = armyOverview(state, 0);
  const sum = rows.length ? `${rows.length} unit${rows.length === 1 ? '' : 's'}${counts.ready ? ` · ${counts.ready} ready` : ''}${recovery.wounded ? ` · ${recovery.wounded} wounded` : ''}` : 'no units';
  const k = `${$('army-panel').open}:${selectedId}:${busy()}:${JSON.stringify(rows)}`;
  if (k === armyKey) return;
  armyKey = k;
  $('army-count').textContent = sum;
  // a closed panel keeps no rows, so reopening never shows a stale list before the toggle redraw
  if (!$('army-panel').open) { $('army').innerHTML = ''; return; }
  if (!rows.length) { $('army').innerHTML = '<li class="hint">You have no units. Recruit in a city.</li>'; return; }
  $('army').innerHTML = rows.map((r) => {
    const rank = RANKS[r.rank].symbol ? ` ${RANKS[r.rank].symbol}` : '';
    const hurt = r.hp < r.maxHp ? ' hurt' : '';
    return `<li><button type="button" data-army="${r.id}" class="army-row ${r.status}${r.id === selectedId ? ' sel' : ''}"
      aria-pressed="${r.id === selectedId}" ${busy() ? 'disabled' : ''}>
      <span class="sym">${r.symbol}</span>
      <span class="nm">${r.hero ? `${esc(r.hero)} <small class="ty">${r.name}</small>` : r.name}${rank}<small>${r.where}${r.kills ? ` · ${r.kills} ⚔` : ''}</small></span>
      <span class="hp${hurt}"${r.hp < r.maxHp ? ` title="${healInTitle(r.healIn)}"` : ''}>${r.hp}/${r.maxHp}${r.hp < r.maxHp ? `<small class="heal-in">✚ ${r.healIn === null ? '–' : r.healIn}</small>` : ''}</span>
      <span class="st">${ARMY_STATUS[r.status].label}</span></button></li>`;
  }).join('');
}

let citiesKey = '';

// Cities panel: every city the player knows – own ones with income and dangers, the others with who holds
// them and which own unit gets to their gates soonest; a click selects the city and shows it on the map.
// Worked out only when the game changes (updateHud runs on every mouse move); the header counts the cities
// even while the panel is closed.
function updateCities() {
  const open = $('cities-panel').open;
  const k = `${open}:${selectedCityId}:${busy()}:${state.turn}:${state.current}:${state.winner}:${JSON.stringify(state.units)}:${JSON.stringify(state.cities)}`;
  if (k === citiesKey) return;
  citiesKey = k;
  const { rows, counts } = cityList(state, 0);
  $('cities-count').textContent = cityListText(counts);
  if (!open) { $('city-list').innerHTML = ''; return; }
  if (!rows.length) { $('city-list').innerHTML = '<li class="hint">You know no cities.</li>'; return; }
  $('city-list').innerHTML = rows.map((r) => {
    const t = cityRowText(r);
    const alert = r.side === 'mine' && (r.threat || r.encircled) ? ' alert' : '';
    return `<li><button type="button" data-city-row="${r.id}" class="city-row ${r.side}${alert}${r.id === selectedCityId ? ' sel' : ''}"
      aria-pressed="${r.id === selectedCityId}" ${busy() ? 'disabled' : ''}>
      <span class="flag"></span><span class="nm">${esc(t.title)}<small>${esc(t.detail)}</small></span></button></li>`;
  }).join('');
}

let intelKey = '';

// Enemy panel (🔍): the enemy units the player knows of – in sight now or last seen in the fog – with the
// known power against their own army. Worked out only when the game changes; the header counts them even
// while the panel is closed.
function updateIntel() {
  const open = $('intel-panel').open;
  const k = `${open}:${selectedId}:${busy()}:${state.turn}:${state.current}:${state.winner}:${JSON.stringify(state.units)}:${JSON.stringify(state.sightings)}`;
  if (k === intelKey) return;
  intelKey = k;
  const intel = enemyIntel(state, 0);
  $('intel-count').textContent = intelText(intel);
  if (!open) { $('intel-sum').textContent = ''; $('intel').innerHTML = ''; return; }
  const sum = intelSummary(intel);
  $('intel-sum').textContent = sum.mix ? `${sum.mix}. ${sum.verdict}` : sum.verdict;
  $('intel').innerHTML = intel.rows.map((r) => {
    const rank = RANKS[r.rank].symbol ? ` ${RANKS[r.rank].symbol}` : '';
    const sel = r.inSight && r.unitId === selectedId;
    return `<li><button type="button" data-intel="${r.unitId}" data-intel-q="${r.q}" data-intel-r="${r.r}" class="intel-row${r.inSight ? '' : ' fog'}${sel ? ' sel' : ''}"
      aria-pressed="${sel}" ${busy() ? 'disabled' : ''} title="${r.inSight ? 'Select it to see who can strike it' : 'Show where it was last seen'}">
      <span class="sym">${r.inSight ? r.symbol : '?'}</span>
      <span class="nm">${r.hero ? `${esc(r.hero)} <small class="ty">${r.name}</small>` : r.name}${rank}<small>${esc(intelRowText(r))}${r.inSight && headingOf(r.unitId) ? ` · ➹ ${esc(headingOf(r.unitId).city)}` : ''}</small></span></button></li>`;
  }).join('');
}

// A row of the enemy panel was clicked: a unit in sight is selected (its strike plan shows), a last-seen
// marker's tile is pointed at.
function selectFromIntel(btn) {
  if (busy()) return;
  const q = Number(btn.dataset.intelQ);
  const r = Number(btn.dataset.intelR);
  const u = unitAt(state, q, r);
  pending = null; rallyPick = null; swapPick = null; patrolPick = null; followPick = null;
  if (u && u.id === Number(btn.dataset.intel) && !btn.classList.contains('fog')) {
    selectedId = u.id;
    selectedCityId = null;
  } else if (btn.classList.contains('fog')) {
    hover = { q, r }; // the marker's tile panel and ghost range show until the pointer moves on the map
  }
  sound.play('click');
  draw();
  pingTile(q, r);
}

// A row of the cities panel was clicked: select the city (and an own unit inside), show it with a pulsing ring.
function selectFromCities(id) {
  const city = state.cities.find((c) => c.id === id);
  if (busy() || !city) return;
  pending = null; rallyPick = null; swapPick = null; patrolPick = null; followPick = null;
  const u = unitAt(state, city.q, city.r);
  selectedId = u && u.owner === 0 ? u.id : null;
  selectedCityId = city.id;
  sound.play('click');
  draw();
  pingTile(city.q, city.r);
}

function toggleCities() {
  const p = $('cities-panel');
  p.open = !p.open;
  citiesKey = '';
  updateCities(); // fill it now – the toggle event comes later
  if (p.open) p.scrollIntoView({ block: 'nearest' });
}

// ---------- map key ----------
// 🗺 panel: every kind of thing on the player's map with a sample picture and what it means now; ⌖ scrolls the
// map to the nearest one (to the selected unit or city, else the capital) and pulses it, again for the next.
let mapKeyCache = '';
let keyCursor = null; // { id, i }: the kind last shown and which of its places

function keyOrigin() {
  const u = selectedId !== null ? getUnit(state, selectedId) : null;
  const c = selectedCityId !== null ? state.cities.find((x) => x.id === selectedCityId) : null;
  const home = state.cities.find((x) => x.owner === 0 && x.capital) || state.cities.find((x) => x.owner === 0);
  const o = u || c || home;
  return o ? { q: o.q, r: o.r } : null;
}

function mapKeyRows() {
  return mapKey(state, 0, keyOrigin());
}

function updateMapKey() {
  const open = $('key-panel').open;
  const rows = open ? mapKeyRows() : null;
  const k = `${open}:${busy()}:${JSON.stringify(keyCursor)}:${JSON.stringify(rows)}`;
  if (k === mapKeyCache) return;
  mapKeyCache = k;
  if (!open) { $('key-count').textContent = ''; $('map-key').innerHTML = ''; return; }
  $('key-count').textContent = mapKeySummary(rows);
  if (!rows.length) { $('map-key').innerHTML = '<li class="hint">You know nothing of the land yet.</li>'; return; }
  $('map-key').innerHTML = rows.map((r) => {
    const at = keyCursor && keyCursor.id === r.id && keyCursor.i < r.count ? `${keyCursor.i + 1}/${r.count}` : `×${r.count}`;
    return `<li class="key-row${keyCursor && keyCursor.id === r.id ? ' sel' : ''}" data-key-id="${r.id}">
      <canvas width="72" height="72" aria-hidden="true"></canvas>
      <span class="nm">${esc(r.name)}<small>${esc(r.text)}</small></span>
      <button type="button" class="secondary go" data-key-go="${r.id}" title="Show where on the map" ${busy() ? 'disabled' : ''}>⌖ ${at}</button></li>`;
  }).join('');
  const dpr = window.devicePixelRatio || 1;
  for (const li of $('map-key').querySelectorAll('li[data-key-id]')) {
    const cv = li.querySelector('canvas');
    cv.width = Math.round(36 * dpr);
    cv.height = Math.round(36 * dpr);
    const c2 = cv.getContext('2d');
    c2.scale(dpr, dpr);
    drawKeySample(c2, li.dataset.keyId, 36);
  }
}

// ⌖ on a key row: the nearest place of that kind, then the next one on each further press.
function showKeySpot(id) {
  if (busy()) return;
  const row = mapKeyRows().find((r) => r.id === id);
  if (!row) return;
  keyCursor = { id, i: keyCursor && keyCursor.id === id ? (keyCursor.i + 1) % row.count : 0 };
  const spot = row.spots[keyCursor.i];
  sound.play('click');
  updateMapKey();
  pingTile(spot.q, spot.r);
}

// The panel lives out of the way (hidden) until the 🗺 button or , brings it up; folding it puts it away again.
function toggleMapKey() {
  const p = $('key-panel');
  setMapKeyShown(p.hidden);
  if (!p.hidden) p.scrollIntoView({ block: 'nearest' });
}

function setMapKeyShown(on) {
  const p = $('key-panel');
  p.hidden = !on;
  p.open = on;
  $('key-open').setAttribute('aria-pressed', String(on));
  keyCursor = null;
  mapKeyCache = '';
  updateMapKey();
}

let treasuryKey = '';

const signed = (n) => (n < 0 ? `−${-n}` : `+${n}`);

// What the enemy would carry off from the treasury if it took a city of yours now (see SACK in rules.js).
function sackNote(risk) {
  if (!risk.city && !risk.capital) return '';
  const parts = [risk.city ? `a city −${risk.city}` : '', risk.capital ? `your capital −${risk.capital}` : ''].filter(Boolean);
  return `<p class="ledger-note sack">🏴 A city lost to the enemy is sacked – it carries off gold: ${parts.join(', ')}.</p>`;
}

// Treasury panel: the income in the header split by source, then every own city with what it pays and
// the gold it loses right now. Redrawn only on change (updateHud runs on every mouse move).
function updateTreasury() {
  const open = $('treasury-panel').open;
  const led = incomeLedger(state, 0);
  const k = `${open}:${selectedCityId}:${state.gold[0]}:${busy()}:${JSON.stringify(led)}`;
  if (k === treasuryKey) return;
  treasuryKey = k;
  $('treasury-count').textContent = `${signed(led.total)} a turn${led.lost ? ` · ${led.lost} lost` : ''}`;
  if (!open) { $('treasury').innerHTML = ''; return; }
  if (!led.cities.length) { $('treasury').innerHTML = '<p class="hint">You hold no cities, so nothing comes in.</p>'; return; }
  const src = led.sources.map((x) => `<li><span class="ic">${x.icon}</span><span>${esc(x.name)}</span><span class="g${x.gold < 0 ? ' neg' : ''}">${signed(x.gold)}</span></li>`).join('');
  const cities = led.cities.map((c) => {
    const parts = c.parts.map((p) => `${LEDGER.sources[p.kind].icon} ${signed(p.gold)}`).join(' · ') || 'pays nothing';
    const lost = c.lost.map((l) => `<span class="lost">${esc(lostText(l))}</span>`).join(' · ');
    return `<li><button type="button" class="ledger-city${c.id === selectedCityId ? ' sel' : ''}" data-ledger-city="${c.id}" ${busy() ? 'disabled' : ''}>
      <span>${c.capital ? '★ ' : ''}${esc(c.name)}</span><span class="g">${signed(c.gold)}</span>
      <small>${parts}${lost ? ` · ${lost}` : ''}</small></button></li>`;
  }).join('');
  $('treasury').innerHTML = `<ul class="ledger">${src}<li class="total"><span></span><span>Per turn</span><span class="g">${signed(led.total)}</span></li></ul>
    ${led.lost ? `<p class="ledger-note lost">Losing ${led.lost} gold a turn: ${[...new Set(led.cities.flatMap((c) => c.lost.map((l) => LEDGER.lost[l.kind].name)))].join(', ')}.</p>` : ''}
    <ul class="ledger-cities">${cities}</ul>
    ${sackNote(sackRisk(state, 0))}
    <p class="ledger-note">At the start of your next turn: about ${state.gold[0]} → ${state.gold[0] + led.total} gold (random events and new seasons can change it).</p>`;
}

// Opens the treasury (header gold, I) and brings it into view; a second press closes it.
function toggleTreasury() {
  const p = $('treasury-panel');
  p.open = !p.open;
  treasuryKey = '';
  updateTreasury(); // fill it now – the toggle event comes later
  if (p.open) p.scrollIntoView({ block: 'nearest' });
}

let advisorKey = '';

// Advisor panel: hints for this turn. Recomputed only when the game changes (updateHud runs often).
function updateAdvisor() {
  const open = $('advisor-panel').open;
  const k = `${open}:${busy()}:${state.turn}:${state.current}:${state.winner}:${state.gold[0]}:${JSON.stringify(state.units)}:${JSON.stringify(state.cities)}`;
  if (k === advisorKey) return;
  advisorKey = k;
  const tips = busy() ? [] : adviseTurn(state, 0);
  $('advisor-count').textContent = busy() || state.current !== 0 || state.winner !== null ? '' : tips.length ? `${tips.length} hint${tips.length === 1 ? '' : 's'}` : 'nothing urgent';
  if (!open) { $('advisor').innerHTML = ''; return; }
  if (!tips.length) {
    const why = state.winner !== null ? 'The game is over.' : busy() || state.current !== 0 ? 'Waiting for your turn…' : 'Nothing urgent – carry on with your plan.';
    $('advisor').innerHTML = `<li class="hint">${why}</li>`;
    return;
  }
  $('advisor').innerHTML = tips.map((t) => `<li><button type="button" class="tip-row ${t.kind}" data-tip-q="${t.q}" data-tip-r="${t.r}"
    ${t.unitId ? `data-tip-unit="${t.unitId}"` : ''} ${t.targetId ? `data-tip-target="${t.targetId}"` : ''} ${t.cityId ? `data-tip-city="${t.cityId}"` : ''}><span class="ic">${t.icon}</span><span>${esc(t.text)}</span></button></li>`).join('');
}

// A hint was clicked: select its unit or city (or just show its tile) and bring it into view.
function selectFromTip(btn) {
  if (busy()) return;
  const unitId = Number(btn.dataset.tipUnit) || null;
  const cityId = Number(btn.dataset.tipCity) || null;
  if (unitId) { selectFromArmy(unitId); return; }
  const target = getUnit(state, Number(btn.dataset.tipTarget) || 0);
  pending = null;
  rallyPick = null;
  swapPick = null; patrolPick = null; followPick = null;
  const city = cityId ? state.cities.find((c) => c.id === cityId) : null;
  const q = Number(btn.dataset.tipQ);
  const r = Number(btn.dataset.tipR);
  const u = unitAt(state, q, r);
  // a focus-fire hint selects the enemy target, so its strike plan (⚔ line and numbered pills) shows
  selectedId = target ? target.id : u && u.owner === 0 ? u.id : null;
  selectedCityId = city ? city.id : null;
  sound.play('click');
  draw();
  bringIntoView(q, r);
}

// Selects a unit from the army list and brings it into view (also inside the zoomed map on a phone).
function selectFromArmy(id) {
  const u = getUnit(state, id);
  if (busy() || !u || u.owner !== 0) return;
  pending = null;
  rallyPick = null;
  swapPick = null; patrolPick = null; followPick = null;
  selectedId = u.id;
  const city = cityAt(state, u.q, u.r);
  selectedCityId = city ? city.id : null;
  sound.play('click');
  draw();
  bringIntoView(u.q, u.r);
}

// Scrolls the zoomed map (phone) to a tile and the page to the map if it is off screen.
function bringIntoView(q, r) {
  const wrap = canvas.parentElement;
  if (wrap.classList.contains('zoomed')) {
    const c = tileCenter(q, r);
    const k = canvas.clientWidth / canvasSize(state).w;
    wrap.scrollTo({ left: c.x * k - wrap.clientWidth / 2, top: c.y * k - wrap.clientHeight / 2 });
  }
  const rect = canvas.getBoundingClientRect();
  if (rect.bottom < 0 || rect.top > window.innerHeight) wrap.scrollIntoView({ block: 'nearest' });
}

let statsShownForEnd = false;
let statsKey = '';
let recordResult = null; // { game, place, previous } of the game that just ended (for the banner)
let medalResult = null; // { game, fresh } – medals the game that just ended earned for the first time
let careerResult = null; // { game, banner } – the win streak text of the game that just ended

// The records list kept in the browser (cleaned; [] without storage).
function readRecords() {
  try { return cleanRecords(JSON.parse(localStorage.getItem(RECORDS_KEY) || '[]')); } catch { return []; }
}

// A game has just ended: its score goes into the records (once per game end; the same game keeps its best).
function noteRecord() {
  const entry = recordEntry(state, GAME_VERSION);
  if (!entry) return;
  const result = addRecord(readRecords(), entry);
  recordResult = { game: entry.game, place: result.place, previous: result.previous, when: entry.when };
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(result.list)); } catch { /* no storage – the banner still shows the score */ }
  const medals = addMedals(readMedals(), state, entry.when);
  medalResult = { game: entry.game, fresh: medals.fresh };
  try { localStorage.setItem(MEDALS_KEY, JSON.stringify(medals.collection)); } catch { /* no storage */ }
  const career = addCareer(readCareer(), careerEntry(state, entry.when));
  careerResult = { game: entry.game, banner: careerBannerText(careerSummary(career.list), state.winner === 0) };
  try { localStorage.setItem(CAREER_KEY, JSON.stringify(career.list)); } catch { /* no storage */ }
  statsKey = '';
}

// The career list kept in the browser (cleaned; [] without storage).
function readCareer() {
  try { return cleanCareer(JSON.parse(localStorage.getItem(CAREER_KEY) || '[]')); } catch { return []; }
}

// The career totals as HTML for the statistics panel ('' before the first finished game).
function careerHtml() {
  const lines = careerLines(careerSummary(readCareer()));
  if (!lines.length) return '';
  return `<h4>📜 Career</h4><ul class="career">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
}

// The medal collection kept in the browser (cleaned; {} without storage).
function readMedals() {
  try { return cleanMedals(JSON.parse(localStorage.getItem(MEDALS_KEY) || '{}')); } catch { return {}; }
}

// The medals as HTML for the statistics panel: held ones in gold (fresh ones of this game marked), the rest greyed.
function medalsHtml() {
  const collection = readMedals();
  const fresh = medalResult && state.winner !== null && medalResult.game === gameKey(state) ? medalResult.fresh : [];
  return `<h4>🎖 Medals <small>${esc(medalSummary(collection))}</small></h4><ul class="medals">` + medalRows(collection).map((m) => {
    const cls = [m.held ? 'held' : 'locked', fresh.includes(m.id) ? 'fresh' : ''].filter(Boolean).join(' ');
    const times = m.count > 1 ? ` ×${m.count}` : '';
    return `<li class="${cls}" title="${esc(m.text)}"><span class="medal-icon">${m.held ? m.icon : '🔒'}</span>`
      + `<b>${esc(m.name)}${times}</b><small>${esc(m.text)}</small></li>`;
  }).join('') + '</ul>';
}

// Score breakdown of a finished game as HTML for the statistics panel ('' while the game goes on).
function scoreHtml() {
  const score = gameScore(state, 0);
  if (!score) return '';
  return `<h4>🏅 Score</h4><p class="score-total"><b>${score.total}</b> point${score.total === 1 ? '' : 's'}</p>`
    + `<ul class="score-lines">${scoreLines(score).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`
    + (rivalOutcome(state) ? `<p class="rival-result">${esc(rivalLine(rivalOutcome(state)))}</p>` : '')
    + '<div class="share"><button id="share-btn" type="button" title="Copy a short summary of this game to paste to a friend">📋 Share result</button>'
    + '<span id="share-status" class="hint" role="status"></span>'
    + '<textarea id="share-text" readonly hidden aria-label="Result to share"></textarea></div>';
}

// Puts the share text of the finished game under the button, selected, and copies it to the clipboard when
// the browser allows; otherwise the player copies it by hand.
async function shareResult() {
  const text = shareText(state, { today: dailyDay(), version: GAME_VERSION, url: pageUrl() });
  if (!text) return;
  const box = $('share-text');
  box.value = text;
  box.hidden = false;
  // tall enough for every line (CSS field-sizing grows it with the text; older browsers get a measured height)
  if (!CSS.supports('field-sizing', 'content')) {
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight + 2}px`;
  }
  box.focus();
  box.select();
  let copied = false;
  try { await navigator.clipboard.writeText(text); copied = true; } catch { /* no clipboard access */ }
  const status = $('share-status');
  if (status) status.textContent = copied ? 'Copied – paste it to a friend.' : 'Copy the text below and send it to a friend.';
}

// The records list as HTML for the statistics panel ('' when there are none); this game's entry is marked.
function recordsHtml() {
  const score = gameScore(state, 0);
  const records = readRecords();
  let html = '';
  if (records.length) {
    const mine = recordResult && score && recordResult.game === gameKey(state) ? recordResult.when : null;
    html += '<h4>🏅 Your records</h4><ol class="records">' + records.map((r) => {
      const t = recordText(r);
      const date = new Date(r.when);
      const day = Number.isNaN(date.getTime()) ? '' : ` · ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
      return `<li${r.when === mine ? ' class="this-game"' : ''}><b>${esc(t.title)}</b> <small>${esc(t.detail)}${day}</small></li>`;
    }).join('') + '</ol>';
  }
  return html;
}

// Statistics panel: power chart and summary. Redrawn only on change (updateHud runs often).
function updateStats() {
  if (!$('stats-panel').open) return;
  const h = state.history || [];
  const hall = hallOfFameHtml(state);
  const marks = timelineFor(state, 0);
  const key = `${h.length}:${state.winner}:${JSON.stringify(state.stats)}:${h.length ? h[h.length - 1].power : ''}:${hall}:${marks.length}`;
  if (key === statsKey) return;
  statsKey = key;
  if (h.length < 2) {
    $('stats').innerHTML = scoreHtml() + '<p class="hint">The chart appears after a few turns.</p>' + recordsHtml() + careerHtml() + medalsHtml();
    return;
  }
  const rows = summaryRows(state).map(([label, a, b]) => `<tr><th>${label}</th><td>${a}</td><td>${b}</td></tr>`).join('');
  $('stats').innerHTML = scoreHtml() + '<h4>Army strength</h4>' + chartSvg(h, { title: 'Army strength over time', marks })
    + '<h4>Cities</h4>' + chartSvg(h, { metric: 'cities', height: 110, title: 'Cities' })
    + `<table class="stats-table"><tr><th></th><th>${PLAYERS[0].name}</th><th>${PLAYERS[1].name}</th></tr>${rows}</table>`
    + '<h4>War timeline</h4>' + timelineHtml(state, 0)
    + '<h4>Hall of fame</h4>' + hall
    + recordsHtml() + careerHtml() + medalsHtml();
  // the newest turning point is the interesting one – show the end of a long timeline
  const tl = $('stats').querySelector('.timeline');
  if (tl) tl.scrollTop = tl.scrollHeight;
}

function canvasPoint(ev) {
  const rect = canvas.getBoundingClientRect();
  const { w, h } = canvasSize(state);
  return { x: ((ev.clientX - rect.left) / rect.width) * w, y: ((ev.clientY - rect.top) / rect.height) * h };
}

function onClick(ev) {
  if (busy()) { anim.skip(); return; }
  if (state.winner !== null) return;
  const p = canvasPoint(ev);
  cursor = null; // a click takes over from the keyboard cursor
  tapHex(pickHex(p.x, p.y), lastPointer === 'touch' || lastPointer === 'pen');
}

// What a click (or Space on the keyboard cursor) on a tile does; touch = wait for a confirming second tap.
function tapHex(hex, touch) {
  const act = decideTap(state, { selectedId, pending, viewer: 0, confirm: touch, rallyCityId: rallyPick, swapUnitId: swapPick, pinKind: pinMode, patrolUnitId: patrolPick, followUnitId: followPick }, hex.q, hex.r);
  pending = null;
  if (act.type === 'none') return;
  if (act.type === 'pin') { pinTap(act.q, act.r, act.kind); return; }
  if (act.type === 'patrol' || act.type === 'patrolCancel') {
    patrolPick = null; followPick = null;
    if (touch) hover = null;
    if (act.type === 'patrol') { doPatrol(act.unitId, act.q, act.r); return; }
    patrolStatus = act.reason ? `No patrol: ${act.reason}.` : '';
    draw();
    return;
  }
  if (act.type === 'follow' || act.type === 'followCancel') {
    followPick = null;
    if (touch) hover = null;
    if (act.type === 'follow') { doFollow(act.unitId, act.leaderId); return; }
    followStatus = act.reason ? `No follow: ${act.reason}.` : '';
    draw();
    return;
  }
  if (act.type === 'swap' || act.type === 'swapCancel') {
    swapPick = null; patrolPick = null; followPick = null;
    if (touch) hover = null;
    if (act.type === 'swap') doSwap(act.unitId, act.otherId);
    else draw();
    return;
  }
  if (act.type === 'rally' || act.type === 'rallyCancel') {
    if (act.type === 'rally' && setRally(state, act.cityId, act.q, act.r)) { sound.play('fortify'); save(); }
    rallyPick = null;
    swapPick = null; patrolPick = null; followPick = null;
    if (touch) hover = null;
    draw();
    return;
  }
  if (act.type === 'preview') {
    // touch: show the path / attack estimate and wait for a second tap
    pending = { q: act.q, r: act.r };
    hover = { q: act.q, r: act.r };
    draw();
    return;
  }
  if (act.type === 'attack') {
    const before = cloneState(state);
    attack(state, act.unitId, act.targetId);
    undoStack = [];
    if (!getUnit(state, act.unitId)) selectedId = null;
    if (touch) hover = null;
    afterAction(before);
    return;
  }
  if (act.type === 'goto') {
    const before = cloneState(state);
    const result = setOrder(state, act.unitId, act.q, act.r);
    moveFollowers(state, act.unitId);
    undoStack = [];
    if (touch) hover = null;
    if (result === 'interrupted') showNotice([], [orderText(getUnit(state, act.unitId), result)]);
    afterAction(before);
    return;
  }
  if (act.type === 'move') {
    const before = cloneState(state);
    moveUnit(state, act.unitId, act.q, act.r);
    moveFollowers(state, act.unitId); // its column catches up (undone together with the move)
    // copy: the animation replays events directly on `before`, so it would mutate it
    if (isUndoableMove(before, state, state.events, 0)) undoStack.push(cloneState(before));
    else undoStack = [];
    const c = cityAt(state, act.q, act.r);
    selectedCityId = c ? c.id : null;
    if (touch) hover = null;
    afterAction(before);
    return;
  }
  selectedId = act.unitId;
  selectedCityId = act.cityId;
  patrolStatus = '';
  followStatus = '';
  // a tap on an empty last-seen marker keeps the tile: its panel and ghost range stay until the next tap
  if (touch) hover = !act.unitId && !act.cityId && lastSeenAt(state, 0, hex.q, hex.r) ? { q: hex.q, r: hex.r } : null;
  draw();
}

// ---------- keyboard cursor ----------
// Screen point (client coordinates) of a tile's centre, for placing the tooltip next to the cursor.
function tileClientPoint(q, r) {
  const c = tileCenter(q, r);
  const rect = canvas.getBoundingClientRect();
  const k = rect.width / canvasSize(state).w;
  return { clientX: rect.left + c.x * k, clientY: rect.top + c.y * k };
}

// Keeps the cursor tile on screen: scrolls the zoomed map (phones) or the page when it left the view.
function keepCursorInView(q, r) {
  const wrap = canvas.parentElement;
  const p = tileClientPoint(q, r);
  const box = wrap.getBoundingClientRect();
  const out = p.clientX < box.left || p.clientX > box.right || p.clientY < box.top || p.clientY > box.bottom
    || p.clientY < 0 || p.clientY > window.innerHeight;
  if (out) bringIntoView(q, r);
}

// Shows the cursor tile like a mouse hover: outline, path, tooltip.
function showCursor() {
  lastPointer = 'keyboard';
  hover = cursor;
  draw();
  keepCursorInView(cursor.q, cursor.r);
  // the tooltip goes below the tile, so the cursor ring and the unit stay visible
  const p = tileClientPoint(cursor.q, cursor.r);
  const k = canvas.getBoundingClientRect().width / canvasSize(state).w;
  showTooltip({ clientX: p.clientX - 12 - HEX_SIZE * k * 0.5, clientY: p.clientY - 12 + HEX_SIZE * k * 0.9 }, hover);
}

function moveCursor(dir, steps = 1) {
  if (busy()) return;
  cursor = cursor ? cursorStep(state, cursor, dir, steps) : cursorStart(state, { selectedId, selectedCityId, viewer: 0 });
  showCursor();
}

// Home: the cursor goes back to the selection, a second press to the own capital.
function cursorToHome() {
  if (busy()) return;
  cursor = cursorHome(state, cursor, { selectedId, selectedCityId, viewer: 0 });
  showCursor();
}

function cursorTap() {
  if (busy()) { anim.skip(); return; }
  if (state.winner !== null) return;
  if (!cursor) { moveCursor(null); return; } // the first Space only shows where the cursor is
  const at = { ...cursor };
  tapHex(at, false);
  if (!cursor) return;
  cursor = at;
  if (!busy()) showCursor(); else hover = cursor;
}

function onMove(ev) {
  if (cursor) { cursor = null; draw(); } // the mouse takes over from the keyboard cursor
  const p = canvasPoint(ev);
  const hex = pickHex(p.x, p.y);
  const prev = hover;
  hover = tileAt(state, hex.q, hex.r) ? hex : null;
  if (!prev || !hover || prev.q !== hover.q || prev.r !== hover.r) {
    draw();
    showTooltip(ev, hover);
  }
}

// Shows the tooltip next to the cursor without letting it overflow the window edge.
function placeTip(tip, ev) {
  tip.hidden = false;
  const x = Math.min(ev.clientX + 12, window.innerWidth - tip.offsetWidth - 8);
  const y = Math.min(ev.clientY + 12, window.innerHeight - tip.offsetHeight - 8);
  tip.style.left = `${Math.max(8, x)}px`;
  tip.style.top = `${Math.max(8, y)}px`;
}

function showTooltip(ev, hex) {
  const tip = $('tooltip');
  if (lastPointer !== 'mouse' && lastPointer !== 'keyboard') { tip.hidden = true; return; } // on touch the preview is in the panel
  const sel = selectedUnit();
  const target = hex && seenUnitAt(hex.q, hex.r);
  if (sel && target && sel.owner === state.current && attackTargets(state, sel).includes(target)) {
    const p = previewAttack(state, sel, target);
    const head = `${attackLabel(sel, target, p)}: −${p.damage}${p.kills ? ' (destroys)' : ''}, counter −${p.counter} · ${OUTLOOK.kinds[attackOutlook(state, sel, target)].name}`;
    tip.innerHTML = `${esc(head)}${breakdownHtml(sel, target)}`;
    placeTip(tip, ev);
  } else if (target) {
    // any visible unit: its stats; a city under it gets a second line
    const lines = [unitTipText(target)];
    const city = cityAt(state, hex.q, hex.r);
    if (city) lines.push(cityTipText(seenCity(city)));
    tip.textContent = lines.join('\n');
    placeTip(tip, ev);
  } else if (hex && lastSeenAt(state, 0, hex.q, hex.r) && !busy()) {
    const g = lastSeenAt(state, 0, hex.q, hex.r);
    tip.textContent = `${lastSeenText(state, g)}\n${ghostRangeText(ghostRange(state, g, 0))}`;
    placeTip(tip, ev);
  } else if (sel && hex && sel.owner === state.current && !busy() && reachable(state, sel).has(key(hex.q, hex.r))) {
    // a tile the unit can move to: zone of control and what could strike it there next turn
    const lines = [];
    if (zocTiles(state, sel.owner).has(key(hex.q, hex.r))) lines.push('Enemy zone of control – the move ends here');
    const aim = aimMoveText(sel, hex.q, hex.r);
    if (aim) lines.push(aim);
    const vantage = vantageMoveText(sel, hex.q, hex.r);
    if (vantage) lines.push(vantage);
    lines.push(exposureText(exposureAt(sel, hex.q, hex.r)));
    const heal = healMoveText(sel, hex.q, hex.r);
    if (heal) lines.push(heal);
    tip.textContent = lines.join('\n');
    placeTip(tip, ev);
  } else if (hex && cityAt(state, hex.q, hex.r) && exploredTiles(state, 0).has(key(hex.q, hex.r))) {
    tip.textContent = cityTipText(seenCity(cityAt(state, hex.q, hex.r)));
    placeTip(tip, ev);
  } else {
    tip.hidden = true;
  }
  // a pinned tile says so (below anything else the tooltip shows)
  const pin = hex && !busy() && pinAt(state, 0, hex.q, hex.r);
  if (pin) {
    if (tip.hidden) tip.textContent = pinTipText(pin);
    else tip.append(`\n${pinTipText(pin)}`);
    placeTip(tip, ev);
  }
}

// The trail an enemy unit left in sight during the last enemy turn, or null.
const trackOf = (u) => tracks.find((t) => t.unitId === u.id) || null;
// The own city that trail is closing in on (enemyHeadings), or null.
const headingOf = (id) => headings.find((h) => h.unitId === id) || null;

function unitTipText(u) {
  const s = unitSummary(state, u);
  const tags = [s.rank !== RANKS[0].name ? s.rank : '', s.fortified ? 'fortified' : '', s.forcedMarch ? 'forced march' : '', s.hitAndRun ? 'hit and run' : '', s.pursuit ? 'can pursue' : '', s.marching ? 'marching' : '', s.patrol && s.owner === 0 ? 'on patrol' : '', s.following !== null && s.owner === 0 ? 'following' : '', s.exploring ? 'exploring' : '', s.sentry && s.owner === 0 ? (s.sentry === 'heal' ? 'resting' : 'on watch') : '', s.skipped && s.owner === 0 ? 'skipped' : '', s.aiming ? 'taking aim' : ''].filter(Boolean);
  if (s.kills) tags.push(`${s.kills} kill${s.kills === 1 ? '' : 's'}`);
  tags.push(...s.perks.map((p) => PERKS.kinds[p].name.toLowerCase()));
  if (s.bounty) tags.push(`bounty ${s.bounty} gold`);
  return `${PLAYERS[s.owner].name}: ${s.hero ? (s.epithet ? `${s.hero} ${s.epithet} (${s.name})` : `${s.hero} the ${s.name}`) : s.name}${tags.length ? ` (${tags.join(', ')})` : ''} · HP ${s.hp}/${s.maxHp}\n`
    + `Attack ${fmt(s.attack)} · Defense ${fmt(s.defense)}${s.notes.length ? ` (${s.notes.join(', ')})` : ''} · Range ${s.range}${s.hilltop ? ' (hilltop)' : ''} · Move ${s.move}`
    + (state.winner === null && wantedText(state, u, 0) ? `\n${wantedText(state, u, 0)}` : '')
    + (mentorText(state, u, 0) ? `\n${mentorText(state, u, 0)}` : '')
    + (u.owner !== 0 && state.winner === null && trackText(trackOf(u)) ? `\n${trackText(trackOf(u))}` : '')
    + (u.owner !== 0 && state.winner === null && headingOf(u.id) ? `\n${headingUnitText(headingOf(u.id))}` : '');
}

// Is the ring around this city something the player can see? (own cities always; others only with every
// tile around them in sight, so a gap hidden in the fog doesn't give itself away)
function siegeShown(city) {
  if (city.owner === null || !siegeText(state, city)) return false;
  if (city.owner === 0) return true;
  const vis = visibleTiles(state, 0);
  return [city, ...neighbors(city.q, city.r)].filter((t) => state.tiles[key(t.q, t.r)]).every((t) => vis.has(key(t.q, t.r)));
}

// The city as the player knows it (out of sight: as last seen – see cityView); null stays null.
function seenCity(city) {
  return city ? cityView(state, 0, city) : null;
}

// "last seen 2 turns ago with a Warrior inside" for a remembered city.
function rememberedText(city) {
  const g = city.seenGarrison ? `${UNIT_TYPES[city.seenGarrison].name} inside` : 'nobody inside';
  return `${citySeenText(state, city)} with ${g}`;
}

function cityTipText(city) {
  const ci = cityInfo(state, city);
  const owner = city.owner === null ? 'neutral' : PLAYERS[city.owner].name;
  const gar = city.remembered ? `🕰 ${rememberedText(city)}` : ci.garrison ? UNIT_TYPES[ci.garrison.type].name : 'no garrison';
  const bs = (city.buildings || []).map((b) => BUILDINGS[b].name).join(', ');
  return `${city.name} (${owner}): +${ci.income} gold/turn · defense +${ci.defensePct} % · ${gar}${bs ? ` · ${bs}` : ''}\n${sizeText(city)}${city.owner === 0 ? `\n${tradeText(state, city)}` : ''}${city.owner === 0 && unrestText(state, city) ? `\n${unrestText(state, city)}` : ''}${breachText(city) ? `\n🧱 ${breachText(city)}` : ''}${siegeShown(city) ? `\n⛓ ${siegeText(state, city)}` : ''}${city.owner === 0 ? `\n${focusText(city)}` : ''}${city.owner === 0 && city.order ? `\n⏳ ${recruitOrderText(state, city)}` : ''}${city.owner === 0 && city.buildOrder ? `\n🏗 ${buildOrderText(state, city)}` : ''}`;
}

// City size line: own cities also show their growth progress; for others (the AI's progress is
// hidden in the fog) only the size is shown.
function sizeText(city) {
  return city.owner === 0 ? growthText(state, city) : growthText(state, city).split(' · ')[0];
}

// After a player action: save and replay what happened (before = state before the action).
async function afterAction(before = null) {
  const events = drainEvents(state);
  updateSightings(state, 0, events);
  save();
  draw();
  if (before && events.length) {
    await anim.play(before, events);
    draw();
  }
}

// End-turn button: shows how many units can still act; while armed it asks for confirmation.
// End-of-turn forecast for the line under the buttons, recomputed only when units, cities or the turn change
// (hovering the map redraws often).
let wrapUpCache = { sig: null, parts: [], danger: [], open: [], openList: [], spare: [], spareList: [], kills: [], killList: [] };
function wrapUpNow() {
  const sig = JSON.stringify([state.turn, state.current, state.winner, state.gold, state.units, state.cities.map((c) => [c.owner, c.breach, c.buildings, c.order, c.buildOrder])]);
  if (sig !== wrapUpCache.sig) {
    const w = turnWrapUp(state, 0);
    wrapUpCache = { sig, parts: wrapUpParts(w, state), danger: w ? w.danger.map((d) => d.unitId) : [], open: w ? w.open.map((o) => o.cityId) : [], openList: w ? w.open : [], spare: w ? w.spare.map((o) => o.cityId) : [], spareList: w ? w.spare : [], kills: w ? w.kills.map((k) => k.unitId) : [], killList: w ? w.kills : [] };
  }
  return wrapUpCache;
}

// The line under the buttons; the "☠ … could fall" part is a button that selects the endangered units in turn,
// the "🚪 … could be taken" part one that selects the open cities in turn, the "⚑ … unspent" part one that
// selects the cities that can still recruit, the "🗡 … could still be destroyed" part one that selects the units
// with a sure kill left.
function updateWrapUp() {
  const { parts, danger, open, spare, kills } = busy() ? { parts: [], danger: [], open: [], spare: [], kills: [] } : wrapUpNow();
  const el = $('wrap-up');
  el.hidden = !parts.length;
  const text = parts.length ? `${WRAP_UP.icon} End of turn: ${parts.join(' · ')}` : '';
  if (el.dataset.text === text) return parts;
  el.dataset.text = text;
  el.textContent = '';
  if (!parts.length) return parts;
  // the warnings come first in the parts: the danger (if any), then the open gates (if any)
  const buttons = new Map();
  if (danger.length) buttons.set(0, { cls: 'wrap-danger', title: 'Visible enemies could destroy these units next turn where they stand – click to show them one by one', go: showEndangered });
  if (open.length) buttons.set(danger.length ? 1 : 0, { cls: 'wrap-danger wrap-open', title: 'Nobody guards these cities and a visible enemy could walk in next turn – click to show them one by one', go: () => showCities(wrapUpNow().open) });
  if (spare.length) buttons.set((danger.length ? 1 : 0) + (open.length ? 1 : 0), { cls: 'wrap-spare', title: 'These cities could still recruit a unit this turn – click to show them one by one', go: () => showCities(wrapUpNow().spare) });
  if (kills.length) buttons.set([danger, open, spare].filter((x) => x.length).length, { cls: 'wrap-spare wrap-kill', title: 'These units could still destroy a visible enemy this turn and survive – click to show them one by one', go: () => showUnits(wrapUpNow().kills) });
  el.append(`${WRAP_UP.icon} End of turn: `);
  parts.forEach((p, i) => {
    if (i) el.append(' · ');
    const spec = buttons.get(i);
    if (spec) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = spec.cls;
      b.textContent = p;
      b.title = spec.title;
      b.addEventListener('click', () => spec.go());
      el.append(b);
    } else el.append(p);
  });
  return parts;
}

// Selects the next own unit the forecast says could fall next turn (after the selected one, then from the first).
function showEndangered() {
  showUnits(wrapUpNow().danger);
}

// Selects the next unit of `ids` (from the forecast) after the selected one, then from the first.
function showUnits(ids) {
  if (busy() || !ids.length) return;
  const at = ids.indexOf(selectedId);
  selectFromArmy(ids[(at + 1) % ids.length]);
}

// Selects the next city of `ids` (from the forecast: open gates or cities that can still recruit) after the
// selected one and brings it into view.
function showCities(ids) {
  if (busy() || !ids.length) return;
  focusCity(state.cities.find((c) => c.id === ids[(ids.indexOf(selectedCityId) + 1) % ids.length]));
}

// ] / [: selects the next / previous own city (capital first); a shown keyboard cursor moves onto it.
function selectNextCity(dir) {
  if (busy()) return;
  const id = cycleCity(state, 0, selectedCityId, dir);
  if (id === null) return;
  const city = state.cities.find((c) => c.id === id);
  focusCity(city);
  if (cursor) { cursor = { q: city.q, r: city.r }; showCursor(); }
}

// A short note under the End turn button for a key that had nothing to do; it fades after a few seconds.
let keyNoteTimer = null;
function showKeyNote(text) {
  const el = $('key-note');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(keyNoteTimer);
  keyNoteTimer = setTimeout(() => { el.hidden = true; }, 3500);
}

// } / {: selects the next / previous own city that can still recruit this turn, in the order of the ⚑ spare-gold
// button (open gates first); a shown keyboard cursor moves onto it. With none, a short note says why.
function selectNextReadyCity(dir) {
  if (busy() || state.winner !== null || state.current !== 0) return;
  const id = cycleReadyCity(state, 0, selectedCityId, dir, wrapUpNow().spare);
  if (id === null) { showKeyNote('No city of yours can recruit now – no gold for a unit, or every city is taken or has an order.'); return; }
  const city = state.cities.find((c) => c.id === id);
  focusCity(city);
  if (cursor) { cursor = { q: city.q, r: city.r }; showCursor(); }
}

// =: buys the ★ suggested unit in the selected city (or the first city that can still recruit), then selects the
// next recruit-ready city, so pressing = again and again spends the gold city by city. With nothing to buy, a note.
function recruitSuggestedKey() {
  if (busy() || state.winner !== null || state.current !== 0) return;
  const got = recruitSuggested(state, 0, selectedCityId, wrapUpNow().spare);
  if (!got) { showKeyNote('Nothing to recruit – no gold for a unit, or every city of yours is taken or has an order.'); return; }
  undoStack = [];
  sound.play('recruit');
  const nextId = cycleReadyCity(state, 0, got.cityId, 1, wrapUpNow().spare);
  const city = state.cities.find((c) => c.id === (nextId ?? got.cityId));
  pending = null; rallyPick = null; swapPick = null; patrolPick = null; followPick = null;
  selectedId = null;
  selectedCityId = city.id;
  if (cursor) { cursor = { q: city.q, r: city.r }; showCursor(); }
  bringIntoView(city.q, city.r);
  afterAction();
}

// *: builds the ★ suggested building in the selected city (or where the advisor would build first) and keeps that
// city selected, so its panel shows what went up. With nothing to build, a note says why.
function buildSuggestedKey() {
  if (busy() || state.winner !== null || state.current !== 0) return;
  const got = buildSuggested(state, 0, selectedCityId);
  if (!got) { showKeyNote('Nothing to build – every building is up, or it would leave too little gold for a recruit.'); return; }
  undoStack = [];
  drainEvents(state);
  sound.play('build');
  const city = state.cities.find((c) => c.id === got.cityId);
  pending = null; rallyPick = null; swapPick = null; patrolPick = null; followPick = null;
  selectedId = null;
  selectedCityId = city.id;
  if (cursor) { cursor = { q: city.q, r: city.r }; showCursor(); }
  bringIntoView(city.q, city.r);
  afterAction();
}

// / and \ select the next / previous visible enemy unit (nearest to the own army first): its panel shows its
// reach and the strike plan against it, so Q works without the mouse; a shown keyboard cursor moves onto it.
function selectNextEnemy(dir) {
  if (busy() || state.winner !== null) return;
  const cur = selectedUnit();
  const id = cycleEnemy(state, 0, cur && cur.owner !== 0 ? cur.id : null, dir);
  if (id === null) return;
  const e = state.units.find((u) => u.id === id);
  pending = null;
  rallyPick = null;
  swapPick = null; patrolPick = null; followPick = null;
  selectedId = e.id;
  selectedCityId = null;
  sound.play('click');
  if (cursor) { cursor = { q: e.q, r: e.r }; showCursor(); }
  else draw();
  bringIntoView(e.q, e.r);
}

// Selects a city on its own (no unit), so its panel and recruit keys apply, and brings it into view.
function focusCity(city) {
  pending = null;
  rallyPick = null;
  swapPick = null; patrolPick = null; followPick = null;
  selectedId = null;
  selectedCityId = city.id;
  sound.play('click');
  draw();
  bringIntoView(city.q, city.r);
}

function updateEndTurnButton() {
  const btn = $('end-turn');
  const wrap = updateWrapUp();
  const idle = state.current === 0 && state.winner === null ? activeUnits(state, 0).length : 0;
  if (endArmed && idle) {
    btn.textContent = 'Really end?';
    btn.title = `${idle} unit${idle === 1 ? '' : 's'} can still act – press again to end the turn`;
    btn.classList.add('armed');
  } else {
    btn.textContent = idle ? `End turn · ${idle}` : 'End turn';
    btn.title = idle ? `${idle} unit${idle === 1 ? '' : 's'} can still act (Tab selects them)` : 'End turn (Enter)';
    btn.classList.remove('armed');
  }
  if (wrap.length) btn.title += `\nEnd of turn: ${wrap.join(', ')}`;
}

function disarmEndTurn() {
  endArmed = false;
  clearTimeout(endArmTimer);
}

// force = skip the reminder (test hook)
function doEndTurn(force = false) {
  if (busy() || state.winner !== null) return;
  if (!force && !endArmed && activeUnits(state, 0).length) {
    // first press with units that can still act: ask for a second press within a few seconds
    endArmed = true;
    clearTimeout(endArmTimer);
    endArmTimer = setTimeout(() => { endArmed = false; draw(); }, 4000);
    sound.play('click');
    draw();
    return;
  }
  disarmEndTurn();
  selectedId = null;
  selectedCityId = null;
  rallyPick = null;
  swapPick = null; patrolPick = null; followPick = null;
  $('tooltip').hidden = true;
  pending = null;
  enemyReplay = null;
  showNotice([]);
  undoStack = [];
  const beforeEnd = cloneState(state);
  endTurn(state);
  const volleys = drainEvents(state).filter((e) => e.type === 'volley'); // the player's walls shoot
  aiRunning = true;
  save();
  draw();
  setTimeout(async () => {
    if (volleys.length) await anim.play(beforeEnd, volleys);
    const before = cloneState(state);
    runAITurn(state);
    const events = drainEvents(state);
    if (state.winner === null) endTurn(state);
    const ended = drainEvents(state);
    const happened = ended.filter((e) => e.type === 'happening' && e.player === 0);
    const grew = ended.filter((e) => e.type === 'grow' && e.player === 0)
      .map((e) => `${state.cities.find((c) => c.id === e.cityId).name} grew to size ${e.size} (+1 gold).`);
    grew.push(...ended.filter((e) => e.type === 'order' && e.player === 0)
      .map((e) => `${UNIT_TYPES[e.unitType].name} recruited in ${state.cities.find((c) => c.id === e.cityId).name} as ordered (−${e.cost} gold).`));
    grew.push(...ended.filter((e) => e.type === 'buildOrder' && e.player === 0)
      .map((e) => `${BUILDINGS[e.building].name} built in ${state.cities.find((c) => c.id === e.cityId).name} – your savings paid off (−${e.cost} gold).`));
    grew.push(...ended.filter((e) => e.type === 'calm' && e.player === 0)
      .map((e) => `${state.cities.find((c) => c.id === e.cityId).name} has accepted your rule and pays taxes again.`));
    grew.push(...ended.filter((e) => e.type === 'breach' && e.breach === 0 && e.player === 0)
      .map((e) => `The walls of ${state.cities.find((c) => c.id === e.cityId).name} are mended.`));
    grew.push(...ended.filter((e) => e.type === 'siege' && e.player === 0).map(siegeNews).filter(Boolean));
    events.push(...ended.filter((e) => e.type === 'volley')); // the AI's walls shoot at the end of its turn
    // the report must be made before the animation, which plays the events on top of `before`
    const report = state.winner === null ? turnReport(before, events, 0) : null;
    enemyReplay = state.winner === null ? enemyTurnReplay(before, events, 0) : null; // copies `before`, which the animation changes
    updateSightings(state, 0, events);
    save();
    await anim.play(before, events);
    // the player's units with move orders walk on
    const beforeOrders = cloneState(state);
    const orders = state.winner === null && state.current === 0 ? runOrders(state, 0) : [];
    const walked = drainEvents(state);
    updateSightings(state, 0, walked);
    save();
    if (walked.length) await anim.play(beforeOrders, walked);
    aiRunning = false;
    keepTurnStart();
    const stopped = orders.filter((o) => ['interrupted', 'blocked', 'lost', 'cityLost', 'resting', 'holding', 'done', 'alert', 'beacon', 'healed'].includes(o.result))
      .map((o) => orderText(getUnit(state, o.unitId), o.result, o));
    const alarms = state.winner === null && state.current === 0 ? beaconAlarms(state, 0).map((a) => alarmText(state, a)) : [];
    showNotice(happened, [...grew, ...alarms, ...stopped], report, seasonNews());
    draw();
  }, 250);
}

// Banner line for a change in the ring around one of the player's cities ('' when nothing worth saying).
function siegeNews(e) {
  const name = state.cities.find((c) => c.id === e.cityId).name;
  if (e.starved) return `⛓ ${name} starves in the enemy ring and shrinks to size ${e.size}.`;
  if (e.lifted) return `⛓ The ring around ${name} is broken – it pays and heals again.`;
  if (e.siege === 1) return `⛓ ${name} is encircled: no gold and no healing there until you break the ring.`;
  return '';
}

// Why a move order stopped, for the banner.
function orderText(unit, result, order = {}) {
  const name = unit ? UNIT_TYPES[unit.type].name : 'A unit';
  if (result === 'beacon') return `${name} on watch was called to arms by the beacon near ${state.cities.find((c) => c.id === order.cityId).name}.`;
  if (result === 'done') return `${name} has explored all the land it can reach.`;
  if (result === 'alert') return `${name} on watch spotted an enemy nearby.`;
  if (result === 'healed') return `${name} is fully healed and ready.`;
  if (result === 'holding') return `${name} reached its post and digs in there at the start of your next turn.`;
  if (result === 'lost') return `${name} lost the unit it followed – order ended.`;
  if (result === 'resting') {
    const city = unit && state.cities.find((c) => c.q === unit.q && c.r === unit.r);
    return `${name} reached ${city ? city.name : 'the city'} and rests until healed.`;
  }
  if (result === 'cityLost') return `${name}'s trip to heal ended: the city is no longer yours.`;
  if (order.heal) return result === 'interrupted' ? `${name} stopped its trip to heal: enemy in sight.` : `${name} can't get through – trip to heal cancelled.`;
  if (order.follow) return result === 'interrupted' ? `${name} stopped following: enemy in sight.` : `${name} can't get through – follow ended.`;
  if (order.patrol) return result === 'interrupted' ? `${name} ended its patrol: enemy in sight.` : `${name} can't get through – patrol ended.`;
  return result === 'interrupted' ? `${name} stopped its march: enemy in sight.` : `${name} can't get through – order cancelled.`;
}

// Trails of the enemy's last turn for the map: every seen track, the one of the selected or hovered
// enemy unit marked `focus` (drawn stronger).
function trackView(sel) {
  if (!tracks.length) return null;
  const hovered = hover && unitAt(state, hover.q, hover.r);
  const ids = new Set([sel, hovered].filter((x) => x && x.owner !== 0).map((x) => x.id));
  return tracks.map((t) => ({ ...t, focus: ids.has(t.unitId) }));
}

// Tiles of the enemy units that came into sight in the last enemy turn and are still there in sight
// (one the player destroyed or that the fog hides again loses its mark).
function sightMarks() {
  if (!sightIds.length) return [];
  const vis = visibleTiles(state, 0);
  return sightIds.map((id) => getUnit(state, id)).filter((u) => u && u.owner !== 0 && vis.has(`${u.q},${u.r}`))
    .map((u) => ({ q: u.q, r: u.r, unitId: u.id }));
}

// Banner at the start of the player's turn (cleared at the next end of turn): a random event that hit
// the player, what the enemy did to them (report from turnReport) and further messages (stopped move orders).
// `news` (a new season) is neutral – it doesn't colour the bar on its own.
function showNotice(happened, extra = [], report = null, news = []) {
  const el = $('notice');
  if (report) { lossMarks = report.spots; sightIds = (report.sighted || []).map((x) => x.unitId); tracks = report.tracks || []; headings = report.headings || []; }
  else if (!happened.length && !extra.length && !news.length) { lossMarks = []; sightIds = []; tracks = []; headings = []; } // cleared together with the banner
  const sight = report ? sightingText(report) : '';
  if (sight) news = [...news, sight]; // neutral, like the season news: it doesn't colour the bar
  const closing = report ? headingText(report) : '';
  if (closing) news = [...news, closing]; // neutral too – a warning, not damage done
  const ev = happened[0];
  const parts = [];
  let good = false;
  if (ev) {
    parts.push(happeningText(ev));
    good = ev.kind === 'harvest' || ev.suppressed;
  }
  const rep = report ? reportText(report) : '';
  if (rep) {
    parts.push(rep);
    if (reportIsBad(report)) good = false;
  }
  parts.push(...extra);
  const quiet = !parts.length; // nothing to report (but maybe news or enemy activity in sight)
  parts.unshift(...news);
  if (quiet && enemyReplay) parts.push(`The enemy was active in sight (${enemyReplay.seen} action${enemyReplay.seen === 1 ? '' : 's'}).`);
  if (!parts.length) { el.hidden = true; return; }
  el.innerHTML = `<span>${esc(parts.join(' '))}</span>${enemyReplay ? ' <button id="replay" class="secondary" title="Watch the enemy\'s last turn again – only what you saw (V)">↺ Replay enemy turn</button>' : ''}`;
  el.className = quiet ? '' : good || (!ev && !extra.length && rep && !reportIsBad(report)) ? 'good' : 'bad';
  el.hidden = false;
  if (ev) sound.play(soundFor(ev, 0));
}

function happeningText(ev) {
  const city = state.cities.find((c) => c.id === ev.cityId);
  const name = HAPPENINGS.kinds[ev.kind].name;
  const place = city ? ` in ${city.name}` : '';
  let text = `${name}${place}`;
  if (ev.kind === 'harvest') text += `: +${ev.gold} gold.`;
  else if (ev.kind === 'plague' && ev.suppressed) text += ', but the infirmary contained it.';
  else if (ev.kind === 'plague') text += ev.hits.length ? `: infected units lost HP (${ev.hits.length}).` : ', but no unit was nearby.';
  else if (ev.suppressed) text += ev.reason === 'temple' ? ', but the temple kept the peace.' : ', but the garrison kept order.';
  else text += `: the city paid no taxes this turn (${ev.gold} gold).`;
  return text;
}

// Last choices in the new game dialog (convenience only; the game works without storage).
function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch { return {}; }
}

function savePrefs(prefs) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* no storage */ }
}

function newGame({ firstVisit = false, challenge = null } = {}) {
  if (busy()) return;
  const dlg = $('new-game-dialog');
  const form = dlg.querySelector('form');
  const prefs = loadPrefs();
  const diff = DIFFICULTY[prefs.difficulty] ? prefs.difficulty : state.difficulty || 'normal';
  form.elements.difficulty.value = diff;
  form.elements.fog.checked = prefs.fog !== false;
  form.elements.happenings.checked = prefs.happenings !== false;
  form.elements.seasons.checked = prefs.seasons !== false;
  form.elements.faction.value = FACTIONS[prefs.faction] ? prefs.faction : 'kingdom';
  form.elements.size.value = MAP_SIZES[prefs.size] ? prefs.size : 'medium';
  $('new-game-warning').hidden = firstVisit || state.winner !== null;
  form.elements.seed.value = challenge ? challengeCode(challenge) : '';
  $('seed-current').textContent = `This map: ${state.seed}`;
  const code = challengeCode(challengeOf(state));
  $('challenge-current').textContent = code ? `This game's challenge code: ${code}` : '';
  showChallenge();
  const today = dailyDay();
  const records = readRecords();
  const career = readCareer();
  $('daily-info').textContent = `${dailyDate(today)}: ${dailyText(today)}. ${dailyResultText(dailyResult(today, records, career))}`;
  showDailyWeek(dailyWeek(today, records, career));
  $('daily-streak').textContent = dailyStreakText(dailyStreak(today, career));
  dlg.showModal();
  if (challenge) {
    $('challenge-box').scrollIntoView({ block: 'center' });
    $('challenge-start').focus();
  }
}

// The page's own address when it is on the web (challenge links make sense only then).
function pageUrl() {
  return /^https?:$/.test(location.protocol) ? location.href.split('#')[0] : null;
}

// The map number field takes a number or a friend's challenge code (or their whole shared text / link): a valid
// code shows what game it is with a button to play it; anything else that isn't a map number is refused.
function showChallenge() {
  const input = $('seed-input');
  const text = input.value.trim();
  const o = parseChallenge(text);
  $('challenge-box').hidden = !o;
  const rival = o ? parseRival(text) : null;
  $('challenge-info').textContent = o ? `${challengeText(o)}. Exactly their map and settings – the choices above don't apply.` : '';
  $('challenge-rival').hidden = !rival;
  $('challenge-rival').textContent = rival ? `🥊 Their result: ${rivalText(rival)} – try to beat it.` : '';
  input.setCustomValidity(o || parseSeed(text).ok ? '' : 'Enter a map number (up to 9 digits) or a challenge code.');
}
$('seed-input').addEventListener('input', showChallenge);
$('challenge-start').addEventListener('click', () => $('new-game-dialog').close('challenge'));

// The challenge week: one button per day (oldest first) marked won / lost / open; a press starts that day's game.
const DAILY_MARKS = { won: '🏆', lost: '✗', open: '·' };
function showDailyWeek(rows) {
  const box = $('daily-week');
  box.replaceChildren();
  for (const row of rows) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `daily-day ${row.status}${row.today ? ' today' : ''}`;
    b.dataset.day = row.day;
    b.title = dailyWeekTip(row);
    b.setAttribute('aria-label', b.title);
    const wd = document.createElement('span');
    wd.textContent = row.today ? 'Today' : row.weekday;
    const num = document.createElement('b');
    num.textContent = row.date.split(' ')[0];
    const mark = document.createElement('span');
    mark.className = 'mark';
    mark.textContent = DAILY_MARKS[row.status];
    b.append(wd, num, mark);
    b.addEventListener('click', () => $('new-game-dialog').close(`daily:${row.day}`));
    box.append(b);
  }
}

function startNewGame(options) {
  state = createGame({ ...options, seed: options.seed ?? randomSeed() });
  updateSightings(state, 0);
  keepTurnStart();
  undoStack = [];
  enemyReplay = null;
  showNotice([]);
  cursor = null;
  selectedId = null;
  selectedCityId = null;
  save();
  resize();
  draw();
}

$('new-game-dialog').addEventListener('close', () => {
  const dlg = $('new-game-dialog');
  const form = dlg.querySelector('form');
  // a friend's challenge: exactly their game; the dialog's choices and saved preferences are left alone
  if (dlg.returnValue === 'challenge' || dlg.returnValue === 'start') {
    const challenge = parseChallenge(form.elements.seed.value);
    // a whole shared text also carries the friend's result: it becomes the score to beat
    if (challenge) { startNewGame({ ...challenge, rival: parseRival(form.elements.seed.value) }); return; }
  }
  if (dlg.returnValue !== 'start') return;
  const options = {
    difficulty: form.elements.difficulty.value,
    fog: form.elements.fog.checked,
    happenings: form.elements.happenings.checked,
    seasons: form.elements.seasons.checked,
    faction: form.elements.faction.value,
    size: form.elements.size.value,
  };
  savePrefs({ ...loadPrefs(), ...options });
  startNewGame({ ...options, seed: parseSeed(form.elements.seed.value).seed });
});
// Today's challenge: the day's own map and settings (the dialog's choices and saved preferences are left alone).
$('daily-start').addEventListener('click', () => $('new-game-dialog').close('daily'));
$('new-game-dialog').addEventListener('close', () => {
  const value = $('new-game-dialog').returnValue;
  if (value === 'daily') startNewGame(dailyChallenge(dailyDay()));
  // a day of the challenge week (only days the week offers, never a typed-in one)
  else if (value.startsWith('daily:')) {
    const day = value.slice(6);
    const week = dailyWeek(dailyDay(), [], []).map((r) => r.day);
    if (week.includes(day)) startNewGame(dailyChallenge(day));
  }
});
// "Load from file" in the new game dialog (it doubles as the main menu)
$('new-game-dialog').addEventListener('close', () => {
  if ($('new-game-dialog').returnValue === 'load') $('file-input').click();
});

// ---------- save files ----------

function fileStatus(text, ok) {
  const el = $('file-status');
  el.textContent = text;
  el.className = ok ? 'ok' : 'bad';
  el.hidden = false;
}

function saveToFile() {
  if (busy()) return;
  const blob = new Blob([exportGame(state, GAME_VERSION)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = saveFileName(state);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  fileStatus(`Saved as ${a.download}`, true);
}

// Loads a game from file text; returns true on success. The current game is replaced only if the
// file is valid.
function loadFromText(text) {
  if (busy()) return false;
  const { state: loaded, error } = importGame(text);
  if (error) {
    $('file-panel').open = true;
    fileStatus(error, false);
    return false;
  }
  adoptState(loaded);
  fileStatus(`Loaded: turn ${state.turn}`, true);
  return true;
}

// Replaces the game in progress with a loaded one (file, slot or an earlier turn).
function adoptState(loaded) {
  state = loaded;
  updateSightings(state, 0);
  keepTurnStart(); // a restart goes back to the moment the game was loaded
  undoStack = [];
  selectedId = null;
  selectedCityId = null;
  lastWinner = state.winner;
  enemyReplay = null;
  showNotice([]);
  save();
  resize();
  draw();
}

$('save-file').addEventListener('click', saveToFile);
$('load-file').addEventListener('click', () => $('file-input').click());
$('file-input').addEventListener('change', async (ev) => {
  const file = ev.target.files && ev.target.files[0];
  ev.target.value = ''; // the same file can be picked again
  if (!file) return;
  if (file.size > 5e6) { $('file-panel').open = true; fileStatus('The file is too big for a saved game.', false); return; }
  loadFromText(await file.text());
});

// ---------- save slots ----------
// Each slot keeps a whole game (slotRecord) under its own storage key. Overwriting a full slot and loading
// (which replaces the game in progress) need a second press, like the end-turn reminder.
let armedSlot = null; // { slot, act } waiting for the confirming press
let armedTimer = null;

function readSlotText(slot) {
  try { return localStorage.getItem(slotKey(slot)); } catch { return null; }
}

function renderSlots() {
  const list = $('slots');
  list.innerHTML = '';
  for (let slot = 1; slot <= SAVE_SLOTS.count; slot++) {
    const info = readSlot(readSlotText(slot));
    const { title, detail } = slotText(info);
    const when = info && info.saved && !info.error ? new Date(info.saved) : null;
    const date = when && !Number.isNaN(when.getTime())
      ? when.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    const li = document.createElement('li');
    li.dataset.slot = slot;
    if (!info) li.className = 'empty';
    const armed = (act) => armedSlot && armedSlot.slot === slot && armedSlot.act === act;
    li.innerHTML = `<div class="slot-text"><b>${slot}.</b> ${esc(title)}`
      + `<small>${esc([detail, date && `saved ${date}`].filter(Boolean).join(' · ')) || 'nothing saved here yet'}</small></div>`
      + `<button class="secondary${armed('save') ? ' armed' : ''}" data-act="save" title="Keep the current game in slot ${slot}">`
      + `${armed('save') ? 'Overwrite?' : '💾 Keep'}</button>`
      + `<button class="secondary${armed('load') ? ' armed' : ''}" data-act="load" title="Go back to the game in slot ${slot}"`
      + `${info && !info.error ? '' : ' disabled'}>${armed('load') ? 'Load?' : '📂 Load'}</button>`;
    list.appendChild(li);
  }
}

function armSlot(slot, act) {
  armedSlot = { slot, act };
  clearTimeout(armedTimer);
  armedTimer = setTimeout(() => { armedSlot = null; renderSlots(); }, 4000);
}

function slotAction(slot, act) {
  if (busy()) return;
  const info = readSlot(readSlotText(slot));
  const confirmed = armedSlot && armedSlot.slot === slot && armedSlot.act === act;
  if (act === 'save') {
    if (info && !confirmed) { armSlot(slot, act); fileStatus(`Slot ${slot} holds a game – press again to overwrite it.`, true); renderSlots(); return; }
    try {
      localStorage.setItem(slotKey(slot), slotRecord(state, GAME_VERSION));
      fileStatus(`Kept in slot ${slot}: turn ${state.turn}`, true);
    } catch {
      fileStatus('Could not keep the game: the browser storage is full or turned off.', false);
    }
  } else if (act === 'load' && info && !info.error) {
    if (!confirmed) {
      armSlot(slot, act);
      fileStatus(`Press again to load slot ${slot} – the game in progress is replaced (keep it in another slot first).`, true);
      renderSlots();
      return;
    }
    if (loadFromText(readSlotText(slot))) fileStatus(`Loaded slot ${slot}: turn ${state.turn}`, true);
  }
  armedSlot = null;
  clearTimeout(armedTimer);
  renderSlots();
}

$('slots').addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-act]');
  if (!btn || btn.disabled) return;
  slotAction(Number(btn.closest('li').dataset.slot), btn.dataset.act);
});
$('file-panel').addEventListener('toggle', () => { if ($('file-panel').open) { renderSlots(); renderRestart(); renderHistory(); } });
$('history').addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-act="rewind"]');
  if (!btn || btn.disabled) return;
  rewindTo(Number(btn.closest('li').dataset.index));
});
$('restart-turn').addEventListener('click', restartTurn);
renderSlots();

// sound: unlock AudioContext on the first gesture, plus the header toggle
window.addEventListener('pointerdown', () => sound.unlock(), { once: true });
window.addEventListener('keydown', () => sound.unlock(), { once: true });
function updateSoundButton() {
  $('sound').textContent = sound.enabled ? '♪' : '♪̸';
  $('sound').setAttribute('aria-pressed', String(sound.enabled));
  $('sound').title = sound.enabled ? 'Sound on (click to turn off)' : 'Sound off (click to turn on)';
}
$('sound').addEventListener('click', () => {
  sound.enabled = !sound.enabled;
  savePrefs({ ...loadPrefs(), sound: sound.enabled });
  updateSoundButton();
  sound.play('click');
});
updateSoundButton();

for (const type of ['pointerdown', 'pointermove']) {
  canvas.addEventListener(type, (ev) => { lastPointer = ev.pointerType || 'mouse'; });
}
$('zoom').addEventListener('click', () => {
  const wrap = document.querySelector('.board-wrap');
  wrap.classList.toggle('zoomed');
  $('zoom').textContent = wrap.classList.contains('zoomed') ? 'Zoom out' : 'Zoom map';
  $('zoom').setAttribute('aria-pressed', wrap.classList.contains('zoomed'));
  minimapCache = null;
  drawMinimap(true);
});
canvas.parentElement.addEventListener('scroll', () => drawMinimap(false), { passive: true });
window.addEventListener('resize', () => drawMinimap(true));
let minimapDrag = false;
$('minimap').addEventListener('pointerdown', (ev) => { minimapDrag = true; $('minimap').setPointerCapture?.(ev.pointerId); minimapJump(ev); });
$('minimap').addEventListener('pointermove', (ev) => { if (minimapDrag) minimapJump(ev); });
for (const type of ['pointerup', 'pointercancel']) $('minimap').addEventListener(type, () => { minimapDrag = false; });
canvas.addEventListener('click', onClick);
canvas.addEventListener('mousemove', onMove);
canvas.addEventListener('mouseleave', () => { hover = null; $('tooltip').hidden = true; draw(); });
$('end-turn').addEventListener('click', () => doEndTurn());
$('new-game').addEventListener('click', () => newGame());
$('banner-new').addEventListener('click', () => newGame());
$('banner-again').addEventListener('click', () => { if (!busy()) startNewGame(restartOptions(state)); });
$('seed-current').addEventListener('click', () => { $('seed-input').value = String(state.seed); });
$('stats-panel').addEventListener('toggle', () => { statsKey = ''; updateStats(); });
$('stats').addEventListener('click', (e) => { if (e.target.closest('#share-btn')) shareResult(); });
$('next-unit').addEventListener('click', selectNextUnit);
$('army-panel').addEventListener('toggle', () => { armyKey = ''; updateArmy(); });
$('advisor-panel').addEventListener('toggle', () => {
  advisorKey = '';
  savePrefs({ ...loadPrefs(), advisor: $('advisor-panel').open });
  updateAdvisor();
});
$('advisor').addEventListener('click', (ev) => {
  const tip = ev.target.closest('button[data-tip-q]');
  if (tip) selectFromTip(tip);
});
$('treasury-panel').addEventListener('toggle', () => { treasuryKey = ''; updateTreasury(); });
$('treasury-open').addEventListener('click', toggleTreasury);
$('treasury').addEventListener('click', (ev) => {
  const row = ev.target.closest('button[data-ledger-city]');
  if (!row || busy()) return;
  const city = state.cities.find((c) => c.id === Number(row.dataset.ledgerCity));
  if (!city || city.owner !== 0) return;
  pending = null; rallyPick = null; swapPick = null; patrolPick = null; followPick = null;
  const u = unitAt(state, city.q, city.r);
  selectedId = u && u.owner === 0 ? u.id : null;
  selectedCityId = city.id;
  sound.play('click');
  draw();
  bringIntoView(city.q, city.r);
});
$('cities-panel').addEventListener('toggle', () => { citiesKey = ''; updateCities(); });
$('intel-panel').addEventListener('toggle', () => { intelKey = ''; updateIntel(); });
$('intel').addEventListener('click', (ev) => {
  const row = ev.target.closest('button[data-intel]');
  if (row) selectFromIntel(row);
});
$('key-panel').addEventListener('toggle', () => { if (!$('key-panel').open && !$('key-panel').hidden) setMapKeyShown(false); });
$('key-open').addEventListener('click', toggleMapKey);
$('map-key').addEventListener('click', (ev) => {
  const go = ev.target.closest('button[data-key-go]');
  if (go) showKeySpot(go.dataset.keyGo);
});
$('cities-open').addEventListener('click', toggleCities);
$('city-list').addEventListener('click', (ev) => {
  const row = ev.target.closest('button[data-city-row]');
  if (row) selectFromCities(Number(row.dataset.cityRow));
});
$('army').addEventListener('click', (ev) => {
  const row = ev.target.closest('button[data-army]');
  if (row) selectFromArmy(Number(row.dataset.army));
});
$('info').addEventListener('click', (ev) => {
  if (ev.target.closest('button[data-undo]')) { undoMove(); return; }
  if (ev.target.closest('button[data-rename]')) { openRename(); return; }
  const pk = ev.target.closest('button[data-pin-kind]');
  if (pk) { pinMode = pk.dataset.pinKind; pinChoice = pinMode; pinStatus = ''; sound.play('click'); draw(); return; }
  const pg = ev.target.closest('button[data-pin-go]');
  if (pg) { const [q, r] = pg.dataset.pinGo.split(',').map(Number); pingTile(q, r); return; }
  if (ev.target.closest('button[data-pin-clear]')) {
    const n = clearPins(state, 0);
    pinStatus = n ? `All ${n} pin${n === 1 ? '' : 's'} taken away.` : '';
    if (n) { sound.play('click'); save(); }
    draw();
    return;
  }
  if (ev.target.closest('button[data-pin-done]')) { togglePins(); return; }
  if (ev.target.closest('button[data-rally]')) { startRallyPick(); return; }
  if (ev.target.closest('button[data-rally-cancel]')) { rallyPick = null; draw(); return; }
  if (ev.target.closest('button[data-rally-clear]')) {
    if (!busy() && clearRally(state, selectedCityId)) { sound.play('click'); save(); }
    draw();
    return;
  }
  const fBtn = ev.target.closest('button[data-focus]');
  if (fBtn) { focusSelected(fBtn.dataset.focus); return; }
  if (ev.target.closest('button[data-levy]')) { levySelected(); return; }
  if (ev.target.closest('button[data-repair-walls]')) {
    if (!busy() && state.current === 0 && repairWalls(state, selectedCityId)) { undoStack = []; drainEvents(state); sound.play('build'); afterAction(); }
    return;
  }
  const boBtn = ev.target.closest('button[data-build-order]');
  if (boBtn) {
    if (!busy() && state.current === 0 && selectedCityId) {
      const city = state.cities.find((c) => c.id === selectedCityId);
      const b = boBtn.dataset.buildOrder;
      const changed = city && (city.buildOrder === b ? clearBuildOrder(state, city.id) : setBuildOrder(state, city.id, b));
      if (changed) { sound.play('click'); save(); }
    }
    draw();
    return;
  }
  if (ev.target.closest('button[data-build-order-cancel]')) {
    if (!busy() && clearBuildOrder(state, selectedCityId)) { sound.play('click'); save(); }
    draw();
    return;
  }
  const oBtn = ev.target.closest('button[data-order]');
  if (oBtn) { recruitOrderSelected(oBtn.dataset.order); return; }
  if (ev.target.closest('button[data-order-cancel]')) {
    if (!busy() && clearRecruitOrder(state, selectedCityId)) { sound.play('click'); save(); }
    draw();
    return;
  }
  if (ev.target.closest('button[data-swap]')) { startSwapPick(); return; }
  if (ev.target.closest('button[data-fortify]')) { fortifySelected(); return; }
  if (ev.target.closest('button[data-march]')) { marchSelected(); return; }
  const perkBtn = ev.target.closest('button[data-perk]');
  if (perkBtn) { perkSelected(perkBtn.dataset.perk); return; }
  if (ev.target.closest('button[data-explore]')) { exploreSelected(); return; }
  if (ev.target.closest('button[data-heal-trip]')) { healTripSelected(); return; }
  if (ev.target.closest('button[data-hold]') && selectedId && !busy()) {
    const u = selectedUnit();
    if (u && setHold(state, u.id, !u.goto.hold)) { save(); draw(); }
    return;
  }
  if (ev.target.closest('button[data-patrol]')) { startPatrolPick(); return; }
  if (ev.target.closest('button[data-follow]')) { startFollowPick(); return; }
  if (ev.target.closest('button[data-sentry]')) { sentrySelected(); return; }
  if (ev.target.closest('button[data-skip]')) { skipSelected(); return; }
  if (ev.target.closest('button[data-pillage]')) { pillageSelected(); return; }
  if (ev.target.closest('button[data-repair]')) { repairSelected(); return; }
  if (ev.target.closest('button[data-road]')) { roadSelected(); return; }
  if (ev.target.closest('button[data-fell]')) { fellSelected(); return; }
  if (ev.target.closest('button[data-plant]')) { plantSelected(); return; }
  if (ev.target.closest('button[data-farm]')) { farmSelected(); return; }
  if (ev.target.closest('button[data-stockade]')) { stockadeSelected(); return; }
  if (ev.target.closest('button[data-beacon]')) { beaconSelected(); return; }
  if (ev.target.closest('button[data-aim]')) { aimSelected(); return; }
  if (ev.target.closest('button[data-disband]')) { disbandSelected(); return; }
  if (ev.target.closest('button[data-strike-plan]')) { strikePlanSelected(); return; }
  const uBtn = ev.target.closest('button[data-upgrade]');
  if (uBtn) { upgradeSelected(uBtn.dataset.upgrade); return; }
  if (ev.target.closest('button[data-cancel-order]') && selectedId) { cancelOrder(state, selectedId); save(); draw(); return; }
  const bBtn = ev.target.closest('button[data-build]');
  if (bBtn && selectedCityId && !busy()) {
    if (build(state, selectedCityId, bBtn.dataset.build)) { undoStack = []; drainEvents(state); sound.play('build'); afterAction(); }
    return;
  }
  const btn = ev.target.closest('button[data-buy]');
  if (btn) recruitSelected(btn.dataset.buy);
});
// Shortcut overlay, generated from the same table as the key handling.
$('keys-open').addEventListener('click', () => $('keys-dialog').showModal());
$('keys-list').innerHTML = SHORTCUTS.map((s) => `<dt><kbd>${s.keys}</kbd></dt><dd>${s.text}</dd>`).join('');

window.addEventListener('keydown', (ev) => {
  if ($('new-game-dialog').open || $('rename-dialog').open) return; // keys belong to the dialog
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return; // leave browser shortcuts alone
  const act = keyAction(ev.key, ev.shiftKey);
  if (!act) return;
  if ($('keys-dialog').open) {
    if (act.type === 'help') $('keys-dialog').close(); // Esc is handled by the dialog itself
    return;
  }
  // arrows and Space belong to a focused button, field or list when there is one
  if ((act.type === 'cursor' || act.type === 'cursorTap' || act.type === 'cursorHome') && ev.target.closest?.('button, input, select, textarea, summary, a, [contenteditable]')) return;
  if (act.type !== 'endTurn' && act.type !== 'escape') ev.preventDefault();
  if (act.type === 'cursor') moveCursor(act.dir, act.steps);
  else if (act.type === 'cursorTap') cursorTap();
  else if (act.type === 'cursorHome') cursorToHome();
  else if (act.type === 'endTurn') doEndTurn(act.force);
  else if (act.type === 'nextUnit') selectNextUnit(act.dir);
  else if (act.type === 'nextCity') selectNextCity(act.dir);
  else if (act.type === 'nextReadyCity') selectNextReadyCity(act.dir);
  else if (act.type === 'recruitSuggested') recruitSuggestedKey();
  else if (act.type === 'buildSuggested') buildSuggestedKey();
  else if (act.type === 'nextEnemy') selectNextEnemy(act.dir);
  else if (act.type === 'undo') undoMove();
  else if (act.type === 'restart') restartTurn();
  else if (act.type === 'fortify') fortifySelected();
  else if (act.type === 'march') marchSelected();
  else if (act.type === 'explore') exploreSelected();
  else if (act.type === 'healTrip') healTripSelected();
  else if (act.type === 'patrol') startPatrolPick();
  else if (act.type === 'follow') startFollowPick();
  else if (act.type === 'sentry') sentrySelected();
  else if (act.type === 'skip') skipSelected();
  else if (act.type === 'pillage') pillageSelected();
  else if (act.type === 'repair') repairSelected();
  else if (act.type === 'road') roadSelected();
  else if (act.type === 'fell') fellSelected();
  else if (act.type === 'plant') plantSelected();
  else if (act.type === 'farm') farmSelected();
  else if (act.type === 'stockade') stockadeSelected();
  else if (act.type === 'beacon') beaconSelected();
  else if (act.type === 'aim') aimSelected();
  else if (act.type === 'disband') disbandSelected();
  else if (act.type === 'strikePlan') strikePlanSelected();
  else if (act.type === 'recruit') recruitSelected(act.unitType);
  else if (act.type === 'help') $('keys-dialog').showModal();
  else if (act.type === 'threats') toggleThreats();
  else if (act.type === 'orders') toggleOrders();
  else if (act.type === 'treasury') toggleTreasury();
  else if (act.type === 'mapKey') toggleMapKey();
  else if (act.type === 'replay') replayEnemyTurn();
  else if (act.type === 'animSpeed') cycleAnimSpeed();
  else if (act.type === 'rally') startRallyPick();
  else if (act.type === 'focus') focusSelected();
  else if (act.type === 'levy') levySelected();
  else if (act.type === 'swap') startSwapPick();
  else if (act.type === 'pins') togglePins();
  else if (act.type === 'escape') {
    if (busy()) { anim.skip(); return; }
    if (pinMode) { togglePins(); return; }
    if (swapPick !== null) { swapPick = null; patrolPick = null; followPick = null; draw(); return; }
    if (patrolPick !== null) { patrolPick = null; followPick = null; draw(); return; }
    if (followPick !== null) { followPick = null; draw(); return; }
    if (rallyPick !== null) { rallyPick = null; draw(); return; }
    if (cursor) { cursor = null; hover = null; $('tooltip').hidden = true; }
    selectedId = null; selectedCityId = null; pending = null; draw();
  }
});

// Watches the enemy's last turn again (V / the button in the banner): the same animation on a copy of
// the state from before that turn, then the map snaps back to now. Plays even with animations off.
async function replayEnemyTurn() {
  if (replaying) { anim.skip(); return; }
  if (busy() || !enemyReplay) return;
  replaying = true;
  selectedId = null; selectedCityId = null; pending = null; rallyPick = null; swapPick = null; patrolPick = null; followPick = null;
  $('tooltip').hidden = true;
  const speed = anim.speed;
  if (!speed) anim.speed = 1;
  const btn = $('replay');
  if (btn) { btn.textContent = '⏹ Skip replay'; btn.setAttribute('aria-pressed', 'true'); }
  updateHud();
  await anim.play(cloneState(enemyReplay.before), enemyReplay.events);
  anim.speed = speed;
  replaying = false;
  const done = $('replay');
  if (done) { done.textContent = '↺ Replay enemy turn'; done.setAttribute('aria-pressed', 'false'); }
  draw();
}
$('log').addEventListener('click', (ev) => {
  const li = ev.target.closest('li.placed');
  if (li) pingTile(Number(li.dataset.q), Number(li.dataset.r));
});
$('notice').addEventListener('click', (ev) => { if (ev.target.closest('#replay')) replayEnemyTurn(); });

// Threat overlay on/off (T / ⚠ button); remembered in the preferences.
function toggleThreats() {
  showThreats = !showThreats;
  savePrefs({ ...loadPrefs(), threats: showThreats });
  updateThreatButton();
  draw();
}

function updateThreatButton() {
  $('threats').setAttribute('aria-pressed', String(showThreats));
}
$('threats').addEventListener('click', toggleThreats);

// Orders overlay on/off (- / ⇢ button): the routes of every standing order; remembered in the preferences.
function toggleOrders() {
  showOrders = !showOrders;
  savePrefs({ ...loadPrefs(), orders: showOrders });
  updateOrdersButton();
  draw();
}

function updateOrdersButton() {
  $('orders').setAttribute('aria-pressed', String(showOrders));
  if (!showOrders) $('orders').title = 'Show the routes of all standing orders of your units (-)';
}
$('orders').addEventListener('click', toggleOrders);
showOrders = loadPrefs().orders === true;
updateOrdersButton();
$('pins').addEventListener('click', togglePins);
$('pin-bar-done').addEventListener('click', togglePins);
showThreats = loadPrefs().threats === true;
updateThreatButton();
$('advisor-panel').open = loadPrefs().advisor !== false; // the advisor can be collapsed for good

// Animation speed (A / header button): normal → fast → off; remembered in the preferences.
function cycleAnimSpeed() {
  animSpeed = nextAnimSpeed(animSpeed.id);
  anim.speed = animSpeed.mult;
  if (!animSpeed.mult) anim.skip(); // turning animations off also finishes the one running
  savePrefs({ ...loadPrefs(), animSpeed: animSpeed.id });
  updateAnimButton();
}

function updateAnimButton() {
  const b = $('anim-speed');
  b.textContent = animSpeed.icon;
  b.setAttribute('aria-pressed', String(animSpeed.mult > 0));
  b.title = `Animations: ${animSpeed.label} (click or A to change)`;
}
$('anim-speed').addEventListener('click', cycleAnimSpeed);
updateAnimButton();

// Recruits in the selected own city (number keys and the panel buttons).
function recruitSelected(type) {
  if (busy() || !selectedCityId) return;
  if (buyUnit(state, selectedCityId, type)) { undoStack = []; sound.play('recruit'); afterAction(); return; }
  const city = state.cities.find((c) => c.id === selectedCityId);
  if (city && city.order !== type) recruitOrderSelected(type); // can't buy it now: order it instead
}

// Orders a unit in the selected own city for a later turn; ordering the same type again cancels it.
function recruitOrderSelected(type) {
  if (busy() || !selectedCityId || state.current !== 0) return;
  const city = state.cities.find((c) => c.id === selectedCityId);
  if (!city) return;
  const changed = city.order === type ? clearRecruitOrder(state, city.id) : setRecruitOrder(state, city.id, type);
  if (changed) { sound.play('click'); save(); }
  draw();
}

// Selects the next unit that can still act (Tab / button), or the previous one with dir -1 (Shift + Tab).
// The button passes a click event, which counts as forward.
function selectNextUnit(dir = 1) {
  if (busy() || state.winner !== null) return;
  pending = null;
  rallyPick = null;
  swapPick = null; patrolPick = null; followPick = null;
  const cur = selectedUnit();
  const next = nextActiveUnit(state, 0, cur && cur.owner === 0 ? cur.id : null, dir === -1 ? -1 : 1);
  selectedId = next ? next.id : null;
  const city = next && cityAt(state, next.q, next.r);
  selectedCityId = city ? city.id : null;
  if (cursor && next) { cursor = { q: next.q, r: next.r }; showCursor(); return; } // the keyboard cursor comes along
  draw();
}

// Skips the selected unit for this turn (Backspace / button in the panel) and moves on to the next unit
// that can act; on a skipped unit it takes the skip back and keeps the selection.
function skipSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  const done = u && u.owner === 0 ? skipUnit(state, u.id) : null;
  if (!done) return;
  // the moves that can still be undone keep the choice, so an undo doesn't quietly take it back
  for (const snap of undoStack) {
    const old = getUnit(snap, u.id);
    if (old) { if (u.skip) old.skip = true; else delete old.skip; }
  }
  save();
  sound.play('click');
  if (done === 'skipped') selectNextUnit();
  else draw();
}

// Fortifies the selected unit (F / button in the panel) and moves on to the next unit that can act.
function fortifySelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0) return;
  if (canDigIn(state, u)) {
    // it already acted: it fortifies at the start of the next turn instead
    digIn(state, u.id);
    undoStack = [];
    afterAction(null);
    selectNextUnit();
    return;
  }
  if (!fortify(state, u.id)) return;
  undoStack = [];
  afterAction(null); // no animation needed – the shield appears right away
  sound.play('fortify');
  selectNextUnit();
}

// Forced march for the selected unit (M / button in the panel): it stays selected with its larger reach.
function marchSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !forceMarch(state, u.id)) return;
  undoStack = [];
  afterAction(null); // the HP loss shows at once; a floater would only repeat the panel
  sound.play('step');
}

// Puts the selected unit on watch (W / button in the panel) and moves on to the next unit that can act.
function sentrySelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !sentry(state, u.id)) return;
  save();
  sound.play('fortify');
  selectNextUnit();
}

// Pillages the enemy resource under the selected unit (P / button in the panel), animated.
function pillageSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !canPillage(state, u)) return;
  const before = cloneState(state);
  pillage(state, u.id);
  undoStack = [];
  afterAction(before);
}

// Repairs the own pillaged resource under the selected unit (R / button in the panel), animated.
function repairSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !canRepair(state, u)) return;
  const before = cloneState(state);
  repair(state, u.id);
  undoStack = [];
  afterAction(before);
}

// Lays a road under the selected unit (B / button in the panel).
function roadSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !canBuildRoad(state, u)) return;
  const before = cloneState(state);
  buildRoad(state, u.id);
  undoStack = [];
  afterAction(before);
}

// Fells the forest under the selected unit (H / button in the panel).
function fellSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !canFell(state, u)) return;
  const before = cloneState(state);
  fellForest(state, u.id);
  undoStack = [];
  afterAction(before);
}

// Plants saplings under the selected unit (N / button in the panel).
function plantSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !canPlant(state, u)) return;
  const before = cloneState(state);
  plantForest(state, u.id);
  undoStack = [];
  afterAction(before);
}

// Lays out a farm under the selected unit (K / button in the panel).
function farmSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !canFarm(state, u)) return;
  const before = cloneState(state);
  buildFarm(state, u.id);
  undoStack = [];
  afterAction(before);
}

// Raises a stockade under the selected unit (O / button in the panel).
function stockadeSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !canStockade(state, u)) return;
  const before = cloneState(state);
  buildStockade(state, u.id);
  undoStack = [];
  afterAction(before);
}

// The selected archer takes aim (Y / button in the panel) and the next unit that can act is selected.
function aimSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !canAim(state, u)) return;
  takeAim(state, u.id);
  undoStack = [];
  afterAction(null); // no animation needed – the crosshair appears right away
  sound.play('fortify');
  selectNextUnit();
}

// Lights a beacon under the selected unit (J / button in the panel).
function beaconSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !canBeacon(state, u)) return;
  const before = cloneState(state);
  lightBeacon(state, u.id);
  undoStack = [];
  afterAction(before);
}

// Sends the selected unit exploring (X / button in the panel); it walks right away, animated.
// Sends the selected wounded unit to heal in the best own city (+ / panel button).
function healTripSelected() {
  if (busy() || state.winner !== null || state.current !== 0) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || u.goto || u.explore || !healTrip(state, u)) return;
  const before = cloneState(state);
  const result = goHeal(state, u.id);
  undoStack = [];
  if (['interrupted', 'blocked', 'resting'].includes(result)) showNotice([], [orderText(getUnit(state, u.id), result, { heal: true })]);
  afterAction(before);
}

function exploreSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !canExplore(state, u)) return;
  const before = cloneState(state);
  const result = setExplore(state, u.id);
  undoStack = [];
  if (result === 'interrupted' || result === 'done') showNotice([], [orderText(getUnit(state, u.id), result)]);
  afterAction(before);
}

// Starts (or cancels) picking the far end of the selected unit's patrol (; / panel button).
function startPatrolPick() {
  if (busy() || state.winner !== null || state.current !== 0) return;
  const u = selectedUnit();
  patrolStatus = '';
  if (patrolPick !== null) { patrolPick = null; followPick = null; draw(); return; }
  if (!u || u.owner !== 0 || onPatrol(u)) return;
  rallyPick = null;
  swapPick = null;
  pending = null;
  patrolPick = u.id;
  sound.play('click');
  draw();
}

// Starts (or cancels) picking the unit the selected one should follow (' / panel button).
function startFollowPick() {
  if (busy() || state.winner !== null || state.current !== 0) return;
  const u = selectedUnit();
  followStatus = '';
  if (followPick !== null) { followPick = null; draw(); return; }
  if (!u || u.owner !== 0 || followingId(u) !== null || onPatrol(u) || followersOf(state, u).length) return;
  rallyPick = null;
  swapPick = null;
  patrolPick = null;
  pending = null;
  followPick = u.id;
  sound.play('click');
  draw();
}

// Orders a unit to follow another; it catches up right away, animated. The follower stays selected.
function doFollow(unitId, leaderId) {
  const before = cloneState(state);
  const result = setFollow(state, unitId, leaderId);
  if (result === null) { draw(); return; }
  undoStack = [];
  sound.play('fortify');
  if (result === 'blocked') showNotice([], [orderText(getUnit(state, unitId), result, { follow: true })]);
  afterAction(before);
}

// Sends a unit patrolling to (q, r) and back; it walks right away, animated.
function doPatrol(unitId, q, r) {
  const before = cloneState(state);
  const result = setPatrol(state, unitId, q, r);
  if (result === null) { draw(); return; }
  undoStack = [];
  sound.play('fortify');
  if (result === 'interrupted' || result === 'blocked') showNotice([], [orderText(getUnit(state, unitId), result, { patrol: true })]);
  afterAction(before);
}

// Retrains the selected unit into another type (button in the panel); it stays selected.
function upgradeSelected(type) {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0) return;
  const before = cloneState(state);
  if (!upgradeUnit(state, u.id, type)) return;
  undoStack = [];
  afterAction(before); // the animation shows "⇧ <type>" and plays the sound
}

// Disbands the selected unit (D / panel button). The first press only arms the button, a second press
// within a few seconds on the same unit dismisses it; the city under it stays selected.
function disbandSelected() {
  if (busy() || state.winner !== null) return;
  const u = selectedUnit();
  if (!u || u.owner !== 0 || !canDisband(state, u)) return;
  clearTimeout(disbandArmTimer);
  if (disbandArmed !== u.id) {
    disbandArmed = u.id;
    disbandArmTimer = setTimeout(() => { disbandArmed = null; draw(); }, 4000);
    sound.play('click');
    draw();
    return;
  }
  disbandArmed = null;
  const before = cloneState(state);
  if (disbandUnit(state, u.id) === false) return;
  undoStack = [];
  selectedId = null;
  pending = null;
  afterAction(before); // the animation shows "✖ disbanded" and plays the sound
}

// Undoes the last undoable move (Z key / panel button); the unit stays selected.
// ---------- restart turn ----------
// The checkpoint is kept when the player's turn begins, a game starts or a game is loaded.
function keepTurnStart() {
  turnStart = turnCheckpoint(state, GAME_VERSION);
  disarmRestart();
  try {
    if (turnStart) localStorage.setItem(TURN_KEY, turnStart);
    else localStorage.removeItem(TURN_KEY);
  } catch { /* no storage: the checkpoint lives in memory only */ }
  keepHistory();
  renderHistory();
}

// ---------- earlier turns ----------
// The browser keeps how the last few own turns began (turnHistory); the Saves panel lists them and a second
// press on "Back" goes back to one. A full storage drops the oldest entries first.
let historyArmed = null; // index of the entry waiting for the confirming press
let historyTimer = null;

let historyList = null; // in-memory copy of the stored list
let historyShown = null; // { list, key, entries } – the panel is redrawn often, the entries only change with the game

function readHistory() {
  if (historyList) return historyList;
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    historyList = Array.isArray(list) ? list : [];
  } catch { historyList = []; }
  return historyList;
}

function keepHistory() {
  let list = turnHistory(readHistory(), state, GAME_VERSION);
  historyList = list;
  while (list.length) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); return; } catch { list = list.slice(1); historyList = list; }
  }
  try { localStorage.removeItem(HISTORY_KEY); } catch { /* no storage */ }
}

function currentHistory() {
  const list = readHistory();
  const key = `${state.seed}|${state.turn}|${state.winner}|${state.current}|${state.difficulty}`;
  if (!historyShown || historyShown.list !== list || historyShown.key !== key) {
    historyShown = { list, key, entries: historyEntries(list, state) };
  }
  return historyShown.entries;
}

function renderHistory() {
  if (!$('file-panel').open) return;
  const entries = currentHistory();
  $('history-box').hidden = !entries.length;
  const list = $('history');
  list.innerHTML = '';
  for (const e of entries) {
    const { title, detail } = historyText(e, state.turn);
    const armed = historyArmed === e.index;
    const li = document.createElement('li');
    li.dataset.index = e.index;
    li.innerHTML = `<div class="slot-text">${esc(title)}<small>${esc(detail)}</small></div>`
      + `<button class="secondary${armed ? ' armed' : ''}" data-act="rewind" title="Go back to how turn ${e.turn} began – everything after it is taken back"`
      + `>${armed ? 'Go back?' : '⟲ Back'}</button>`;
    list.appendChild(li);
  }
}

function rewindTo(index) {
  if (busy()) return;
  const text = readHistory()[index];
  const check = rewindCheck(text, state);
  if (!check.state) { historyArmed = null; fileStatus(`Can't go back: ${check.reason}`, false); renderHistory(); return; }
  if (historyArmed !== index) {
    historyArmed = index;
    clearTimeout(historyTimer);
    historyTimer = setTimeout(() => { historyArmed = null; renderHistory(); }, 4000);
    fileStatus(`Press again to go back to turn ${check.state.turn} – everything after it is taken back (keep the game in a slot first).`, true);
    sound.play('click');
    renderHistory();
    return;
  }
  historyArmed = null;
  clearTimeout(historyTimer);
  disarmEndTurn();
  adoptState(carryPins(state, check.state, 0)); // pins stay when going back
  sound.play('click');
  fileStatus(`Back at the start of turn ${state.turn}.`, true);
  renderHistory();
  renderRestart();
}

function disarmRestart() {
  restartArmed = false;
  clearTimeout(restartTimer);
}

// First press arms, the second (within 4 s) puts the board back to how the turn began.
function restartTurn() {
  if (busy()) return;
  const check = restartCheck(turnStart, state);
  if (!check.state) { disarmRestart(); renderRestart(); return; }
  if (!restartArmed) {
    restartArmed = true;
    clearTimeout(restartTimer);
    restartTimer = setTimeout(() => { restartArmed = false; renderRestart(); }, 4000);
    $('file-panel').open = true;
    sound.play('click');
    renderRestart();
    return;
  }
  disarmRestart();
  disarmEndTurn();
  state = carryPins(state, check.state, 0); // pins placed this turn stay
  undoStack = [];
  selectedId = null;
  selectedCityId = null;
  pending = null;
  rallyPick = null;
  swapPick = null; patrolPick = null; followPick = null;
  $('tooltip').hidden = true;
  sound.play('click');
  save();
  resize();
  draw();
  fileStatus(`Turn ${state.turn} restarted – the board is as it was when the turn began.`, true);
}

// The restart button in the Saves panel (worked out only while the panel is open).
function renderRestart() {
  const btn = $('restart-turn');
  if (!$('file-panel').open) return;
  const check = restartCheck(turnStart, state);
  const { label, title } = restartText(check, state.turn, restartArmed && !!check.state);
  btn.textContent = label;
  btn.title = title;
  btn.disabled = !check.state || busy();
  btn.classList.toggle('armed', restartArmed && !!check.state);
}

function undoMove() {
  if (busy() || !undoStack.length) return;
  const movedId = selectedId;
  state = carryPins(state, undoStack.pop(), 0); // pins are notes, not moves – they stay
  pending = null;
  selectedId = getUnit(state, movedId) ? movedId : null;
  const u = selectedUnit();
  const c = u && cityAt(state, u.q, u.r);
  selectedCityId = c ? c.id : null;
  sound.play('click');
  save();
  draw();
}

// Hook for automated tests (Playwright).
window.__game = {
  getState: () => state,
  endTurn: () => doEndTurn(true),
  pressEndTurn: () => doEndTurn(),
  undo: undoMove,
  restartTurn,
  canRestart: () => !!restartCheck(turnStart, state).state,
  keepTurnStart,
  canUndo: () => undoStack.length > 0,
  nextUnit: selectNextUnit,
  selectedId: () => selectedId,
  cursor: () => cursor,
  selectedCityId: () => selectedCityId,
  rallyPicking: () => rallyPick,
  swapPicking: () => swapPick,
  patrolPicking: () => patrolPick,
  followPicking: () => followPick,
  pinMode: () => pinMode,
  togglePins,
  isBusy: busy,
  version: GAME_VERSION,
  setAnimSpeed: (x) => { anim.speed = x; },
  animSpeed: () => ({ id: animSpeed.id, speed: anim.speed }),
  refresh: () => { resize(); draw(); },
  newGame: (seed, options = {}) => { state = createGame({ seed, ...options }); updateSightings(state, 0); keepTurnStart(); undoStack = []; enemyReplay = null; showNotice([]); resize(); draw(); },
  showNotice: (events) => { showNotice(events); draw(); },
  // shows the enemy-turn banner for events made on top of the state `before`
  showReport: (before, events) => { showNotice([], [], turnReport(before, events, 0)); draw(); },
  lossMarks: () => lossMarks,
  sightMarks: () => sightMarks(),
  tracks: () => tracks,
  headings: () => headings,
  ping: () => (ping ? { q: ping.q, r: ping.r } : null),
  // sets the enemy turn to replay from events made on top of `before` and shows its banner
  setReplay: (before, events) => { enemyReplay = enemyTurnReplay(before, events, 0); showNotice([], [], turnReport(before, events, 0)); draw(); },
  replayInfo: () => (enemyReplay ? { seen: enemyReplay.seen, events: enemyReplay.events.length, replaying } : null),
  replay: replayEnemyTurn,
  ghosts: () => lastSeen(state, 0),
  ghostRange: () => { const v = ghostRangeView(); return v ? { tiles: v.tiles.size, turns: v.turns, cities: v.cities.map((c) => c.name) } : null; },
  // recomputes the last-seen markers after a test changed the state directly
  updateSightings: (events = []) => { updateSightings(state, 0, events); draw(); },
  threatsShown: () => showThreats,
  ordersShown: () => showOrders,
  exportText: () => exportGame(state, GAME_VERSION),
  loadText: loadFromText,
};

$('size-options').innerHTML = Object.entries(MAP_SIZES).map(([id, m]) => `
  <label><input type="radio" name="size" value="${id}" ${id === 'medium' ? 'checked' : ''}> <b>${m.name}</b> <small>${m.cols} × ${m.rows}, ${m.neutralCities + 2} cities – ${m.desc}</small></label>`).join('');

// Faction options in the dialog are generated from rules.js so new factions show up automatically.
$('faction-options').innerHTML = Object.entries(FACTIONS).map(([id, f], i) => `
  <label><input type="radio" name="faction" value="${id}" ${i === 0 ? 'checked' : ''}> <b>${f.name}</b> <small>${f.desc}</small></label>`).join('');

// A checkpoint kept before the page was closed still counts; otherwise this turn's checkpoint is taken now.
try { turnStart = localStorage.getItem(TURN_KEY); } catch { turnStart = null; }
{
  const check = restartCheck(turnStart, state);
  if (!check.state && check.reason !== 'nothing to take back yet') keepTurnStart();
}

$('version').textContent = `v${GAME_VERSION}`;
$('version').title = `Version ${GAME_VERSION} from ${GAME_DATE}`;

updateSightings(state, 0);
resize();
draw();
// first visit (no saved game): the new game dialog acts as the main menu
// a challenge link (…#play=HEX-…) opens the new game dialog with the friend's game ready; the address is cleaned
// so a reload doesn't ask again
const linked = parseChallenge(decodeURIComponent(location.hash || ''));
if (linked) {
  try { history.replaceState(null, '', location.pathname + location.search); } catch { /* keep the hash */ }
  newGame({ firstVisit: !hadSave, challenge: linked });
} else if (!hadSave) newGame({ firstVisit: true });
