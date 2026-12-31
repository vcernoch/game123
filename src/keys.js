// Keyboard shortcuts: one table drives both the key handling and the `?` overlay, so they can't
// disagree. Pure module without DOM.
import { UNIT_TYPES, FORCED_MARCH } from './rules.js';
import { CURSOR_JUMP } from './input.js';

const RECRUIT_TYPES = Object.keys(UNIT_TYPES);
const ARROWS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

// keys: what is shown in the overlay; match(key, shift) decides whether a keydown belongs to the entry.
export const SHORTCUTS = [
  { keys: 'Tab', text: 'select the next unit that can still act', action: () => ({ type: 'nextUnit' }), match: (k, shift) => k === 'Tab' && !shift },
  { keys: 'Shift + Tab', text: 'select the previous unit that can still act (back to one you skipped)', action: () => ({ type: 'nextUnit', dir: -1 }),
    match: (k, shift) => k === 'Tab' && shift },
  { keys: '] / [', text: 'select the next / previous city of yours (capital first) – then the number keys recruit there and C, G, L work on it',
    action: (k) => ({ type: 'nextCity', dir: k === '[' ? -1 : 1 }), match: (k) => k === ']' || k === '[' },
  { keys: '/ / \\', text: 'select the next / previous enemy unit in sight (nearest to your army first) – its panel shows what it can do, Q plans a strike on it',
    action: (k) => ({ type: 'nextEnemy', dir: k === '\\' ? -1 : 1 }), match: (k) => k === '/' || k === '\\' },
  { keys: 'Enter / E', text: 'end the turn (press twice if units can still act)', action: () => ({ type: 'endTurn', force: false }),
    match: (k, shift) => (k === 'Enter' || k === 'e' || k === 'E') && !shift },
  { keys: 'Shift + Enter', text: 'end the turn right away', action: () => ({ type: 'endTurn', force: true }),
    match: (k, shift) => k === 'Enter' && shift },
  { keys: 'F', text: 'fortify the selected unit (if it already moved or attacked: it digs in at the start of your next turn)', action: () => ({ type: 'fortify' }), match: (k) => k === 'f' || k === 'F' },
  { keys: 'M', text: `forced march: the selected unit gets +${FORCED_MARCH.bonus} move this turn for ${FORCED_MARCH.hpCost} HP, but can't attack or heal`, action: () => ({ type: 'march' }),
    match: (k) => k === 'm' || k === 'M' },
  { keys: 'W', text: 'sentry: the selected unit keeps watch (a wounded one rests until healed) and Tab skips it until an enemy comes near',
    action: () => ({ type: 'sentry' }), match: (k) => k === 'w' || k === 'W' },
  { keys: 'Backspace', text: 'skip the selected unit for the rest of this turn: Tab and the end-turn reminder pass it by, next turn it is back (again: take it back)',
    action: () => ({ type: 'skip' }), match: (k) => k === 'Backspace' },
  { keys: 'Q', text: 'carry out the strike plan against the selected enemy unit: everyone who must move steps in, then they strike in order',
    action: () => ({ type: 'strikePlan' }), match: (k) => k === 'q' || k === 'Q' },
  { keys: 'X', text: 'send the selected unit exploring the fog on its own', action: () => ({ type: 'explore' }), match: (k) => k === 'x' || k === 'X' },
  { keys: '+', text: 'go heal: the selected wounded unit marches to the city of yours where it gets whole soonest and rests there until healed',
    action: () => ({ type: 'healTrip' }), match: (k) => k === '+' },
  { keys: ';', text: 'patrol: then tap the far end – the selected unit walks back and forth by itself each turn until an enemy shows up',
    action: () => ({ type: 'patrol' }), match: (k) => k === ';' },
  { keys: "'", text: 'follow: then tap a unit of yours – the selected unit keeps next to it, catching up whenever it moves',
    action: () => ({ type: 'follow' }), match: (k) => k === "'" },
  { keys: 'P', text: 'pillage the enemy resource or burn the enemy farm under the selected unit (gold for you, a loss for its owner)', action: () => ({ type: 'pillage' }),
    match: (k) => k === 'p' || k === 'P' },
  { keys: 'R', text: 'repair a pillaged resource of yours under the selected unit (costs a little gold)', action: () => ({ type: 'repair' }),
    match: (k) => k === 'r' || k === 'R' },
  { keys: 'B', text: 'build a road on the tile of your territory under the selected unit (costs a little gold)', action: () => ({ type: 'road' }),
    match: (k) => k === 'b' || k === 'B' },
  { keys: 'H', text: 'fell the forest of your territory under the selected unit (timber gold; the tile becomes plains)', action: () => ({ type: 'fell' }),
    match: (k) => k === 'h' || k === 'H' },
  { keys: 'N', text: 'plant saplings on plains of your territory under the selected unit (costs a little gold; a forest grows in a few rounds)',
    action: () => ({ type: 'plant' }), match: (k) => k === 'n' || k === 'N' },
  { keys: 'K', text: 'build a farm on plains next to your city under the selected unit (costs a little gold; the city grows faster)',
    action: () => ({ type: 'farm' }), match: (k) => k === 'k' || k === 'K' },
  { keys: 'O', text: 'raise a stockade on the tile of your territory under the selected unit (costs a little gold; units of yours there defend better)',
    action: () => ({ type: 'stockade' }), match: (k) => k === 'o' || k === 'O' },
  { keys: 'J', text: 'light a beacon on the tile of your territory under the selected unit (costs a little gold; you see the land around it)',
    action: () => ({ type: 'beacon' }), match: (k) => k === 'j' || k === 'J' },
  { keys: 'Y', text: 'take aim with the selected archer: it shoots the first enemy that moves into its range before your next turn',
    action: () => ({ type: 'aim' }), match: (k) => k === 'y' || k === 'Y' },
  { keys: 'S', text: 'swap places with a neighbouring unit of yours (then tap it; at once if there is only one)', action: () => ({ type: 'swap' }),
    match: (k) => k === 's' || k === 'S' },
  { keys: 'G', text: 'set the rally point of the selected city: units recruited there march to it', action: () => ({ type: 'rally' }),
    match: (k) => k === 'g' || k === 'G' },
  { keys: 'C', text: 'change the focus of the selected city (balanced → commerce → granary → fortress)', action: () => ({ type: 'focus' }),
    match: (k) => k === 'c' || k === 'C' },
  { keys: 'L', text: 'levy a free Warrior in the selected city (size 2+; the city loses a size)', action: () => ({ type: 'levy' }),
    match: (k) => k === 'l' || k === 'L' },
  { keys: 'D', text: 'disband the selected unit (press twice; in an own city it returns some gold)', action: () => ({ type: 'disband' }),
    match: (k) => k === 'd' || k === 'D' },
  { keys: 'A', text: 'change the animation speed (normal → fast → off)', action: () => ({ type: 'animSpeed' }),
    match: (k) => k === 'a' || k === 'A' },
  { keys: 'V', text: 'replay the enemy\'s last turn – what you saw of it (until you end your turn)', action: () => ({ type: 'replay' }),
    match: (k) => k === 'v' || k === 'V' },
  { keys: 'I', text: 'open or close the treasury: where your income comes from and what you are losing', action: () => ({ type: 'treasury' }),
    match: (k) => k === 'i' || k === 'I' },
  { keys: 'T', text: 'show or hide the enemy threat overlay', action: () => ({ type: 'threats' }), match: (k) => k === 't' || k === 'T' },
  { keys: '-', text: 'show or hide the routes of all standing orders of your units (marches, patrols, healing trips, followers)',
    action: () => ({ type: 'orders' }), match: (k) => k === '-' },
  { keys: 'Z', text: 'undo the last move (if it revealed nothing)', action: () => ({ type: 'undo' }), match: (k) => k === 'z' || k === 'Z' },
  { keys: 'U', text: 'restart the turn: the board goes back to how your turn began (press twice)', action: () => ({ type: 'restart' }), match: (k) => k === 'u' || k === 'U' },
  { keys: '.', text: 'map pins: turn pin mode on or off – then a tap places a pin (attack, hold, note, danger) on a tile you know, a second tap takes it away',
    action: () => ({ type: 'pins' }), match: (k) => k === '.' },
  { keys: ',', text: 'open or close the map key: what the signs on your map mean, and where the nearest of each is',
    action: () => ({ type: 'mapKey' }), match: (k) => k === ',' },
  { keys: `1–${RECRUIT_TYPES.length}`, text: `recruit in the selected city (${RECRUIT_TYPES.map((t, i) => `${i + 1} ${UNIT_TYPES[t].name}`).join(', ')}); without gold or room it orders the unit for the start of a later turn`,
    action: (k) => ({ type: 'recruit', unitType: RECRUIT_TYPES[Number(k) - 1] }),
    match: (k) => /^[1-9]$/.test(k) && Number(k) <= RECRUIT_TYPES.length },
  { keys: '← ↑ → ↓', text: 'move the map cursor one tile (it starts on the selected unit or city, or your capital); the tile shows its tooltip and path like the mouse would',
    action: (k) => ({ type: 'cursor', dir: ARROWS[k] }), match: (k, shift) => k in ARROWS && !shift },
  { keys: 'Shift + ← ↑ → ↓', text: `move the map cursor ${CURSOR_JUMP} tiles at once (it stops at the map edge)`,
    action: (k) => ({ type: 'cursor', dir: ARROWS[k], steps: CURSOR_JUMP }), match: (k, shift) => k in ARROWS && shift },
  { keys: 'Home', text: 'bring the map cursor back to the selected unit or city – press again to go to your capital',
    action: () => ({ type: 'cursorHome' }), match: (k) => k === 'Home' },
  { keys: 'Space', text: 'act on the cursor tile like a click: select, move there, attack, march', action: () => ({ type: 'cursorTap' }),
    match: (k) => k === ' ' || k === 'Spacebar' },
  { keys: 'Esc', text: 'cancel the selection, skip an animation, close this help', action: () => ({ type: 'escape' }), match: (k) => k === 'Escape' },
  { keys: '?', text: 'show or hide this list', action: () => ({ type: 'help' }), match: (k) => k === '?' },
];

// Action for a keydown, or null. Returns e.g. { type: 'recruit', unitType: 'archer' }.
export function keyAction(key, shift = false) {
  const entry = SHORTCUTS.find((s) => s.match(key, shift));
  return entry ? entry.action(key) : null;
}

// Hotkey number for recruiting a unit type ('1'…), for labels on the buttons.
export const recruitKey = (type) => String(RECRUIT_TYPES.indexOf(type) + 1);
