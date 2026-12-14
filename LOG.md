# Development log

Newest entry on top. Format: date – what was done – test status – questions for Vladimír.

## 2026-12-14 – Share result (v0.92.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.92.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (205 logic tests + smoke).
- Phase 38 was done, so a new Phase 39 (sharing), own improvement. The daily challenge is "the same map for everyone today", but there was no way to tell a friend how you did except retyping the numbers. Now a finished game gives a short Wordle-style text. Plain text through the clipboard only – no server, account or tracking.
- `SHARE` in `rules.js` (`strip` 10, `ahead` 1.25). In `game.js`: `strengthStrip(history, player)` (pure; up to 10 squares evenly picked from the strength history, first and last turn kept; 🟩 when the player's army power is ≥ 1.25× the enemy's, 🟥 the other way round, else 🟨; '' with under 2 turns) and `shareText(state, { today, version })` (pure; null while the game goes on) – title with version and "📅 Daily challenge 13 Dec" (via `dailyOf`) or "map 4242", "🏆 Victory in round 14 (par 20)" / "☠ Defeat in round 14", map size (or 9×7 for a custom one) · factions · difficulty · "no fog", "🏅 points · ⚔ destroyed · 🏰 taken · ✝ lost", the strip. Old games without factions skip them.
- UI: "📋 Share result" under the score breakdown in the statistics; a press shows the text in a read-only box, selected, and copies it (`navigator.clipboard`); the status line says "Copied – paste it to a friend." or asks to copy it by hand when the browser refuses. The box grows with the text (`field-sizing: content`, measured height in older browsers). Help text updated.
- No state structure change (`state.version` stays 44), no rule or AI change, nothing new in localStorage.
- Tests: +1 logic (strip thresholds both ways, empty / one-turn / junk history, 37 turns squeezed to 10 squares keeping both ends; no text while playing, exact won-game text, lost game without fog, factions or stats, custom map size with 0 points, a daily challenge named while recognised and the map number when too old or without a day, purity). Smoke test: after the played-out game the box is hidden until the button is pressed, then shows exactly `shareText` selected with a status line (`artifacts/screenshot-share.png`, `artifacts/screenshot-share-mobile.png`).
- Status: `npm run check` green (206 logic tests + smoke).

## 2026-12-14 – Challenge week and daily streak (v0.91.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.91.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (204 logic tests + smoke).
- Phase 38 (challenges), second own improvement. The daily challenge only showed today: a day you missed was gone from the dialog (though its game was still recognised for 7 days), and nothing rewarded coming back day after day.
- `DAILY.streakDays` (366) in `rules.js`. In `game.js`: `dailyWeekday`, `dailyStatus(result)` (won / lost / open), `dailyWeek(today, records, career)` (pure; the last `DAILY.days` challenges oldest first, today last, each with its `dailyResult`), `dailyWeekTip`, `dailyStreak(today, career)` → `{ current, best }` (days in a row whose challenge was won – whenever it was played, so a missed day won later fills the gap – counted from yesterday while today's is still open; best run within the last 366 days), `dailyStreakText`.
- UI: under the daily button a row of 7 day buttons (weekday, day number, 🏆 / ✗ / ·; today outlined in gold) – a press starts that day's challenge (only days the week offers); a "🔥 Daily streak: 3 days won in a row (best 5)." line when there is one. The side panel already names a past day's challenge ("📅 Daily challenge of 8 Dec"). Help text updated. `package-lock.json` version brought in line (it had stayed at 0.89.0).
- No state structure change (`state.version` stays 44), no rule or AI change, nothing new in localStorage.
- Tests: +1 logic (weekdays incl. leap day, malformed days, 7 days oldest first across a year end, statuses and tooltips from career/records, an unrelated game counts for no day, streak from yesterday, extended by today's win, a gap filled later, broken after two quiet days with the best kept, losses only, junk, wins older than the window, every day starts its recognised game). Smoke test: the dialog shows the 7 day buttons matching `dailyWeek` with today last, fits a 390 px phone without sideways scroll, a press on the oldest day starts that day's challenge and the side panel names it (`artifacts/screenshot-daily-week.png`, `artifacts/screenshot-daily-week-mobile.png`).
- Status: `npm run check` green (205 logic tests + smoke).

## 2026-12-13 – Daily challenge (v0.90.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.90.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (203 logic tests + smoke).
- Phase 37 was done, so a new Phase 38 (challenges), own improvement. Records, medals and career give reasons to replay, but every game starts from a random or hand-typed map; there was no "game of the day" to come back to or compare with a friend. Works entirely offline – the challenge is made from the date, no server or account.
- `DAILY` in `rules.js` (`sizes`, `difficulties` – Normal twice as likely as Hard, `days` 7). In `game.js`: `dailyDay(date)` (local "YYYY-MM-DD"), `dailyChallenge(day)` (pure; FNV-1a hash of the date → seed 1–999 999 999, size, faction, AI faction as `createGame` would pick, difficulty; fog, events, seasons on; null for a malformed or impossible date), `dailyKey`, `dailyOf(state, today)` (the day whose key the game has, today or up to 6 days back – a game started before midnight is still the challenge; computed, nothing stored), `dailyDate`, `dailyText`, `dailyResult(day, records, career)`, `dailyResultText`. `createGame`'s default AI faction moved into `defaultAiFaction` (same result).
- UI: "📅 Today's challenge" box at the top of the new game dialog ("13 Dec: Medium map · Kingdom · Hard. Not played yet – the same map for everyone today." / "🏆 Won in round 17 · best score 1180."); the button starts the game without touching the saved dialog choices; the side panel shows "📅 Daily challenge of 13 Dec". Help text updated.
- Known limitation: the best score comes from the records list (best 8 games), so a weak daily result that fell out of it shows only won/not won from the career.
- No state structure change (`state.version` stays 44), no rule or AI change.
- Tests: +1 logic (local day, malformed/impossible dates, leap day, 60 days deterministic with distinct seeds and every size/faction/difficulty appearing, seed fits the map number field, the started game matches the key, recognised 6 days later but not 7 or before its day, restart keeps it, other settings don't match, year end, texts, results from records/career incl. junk). Smoke test: the dialog names today's challenge, the button starts it (seed, difficulty, faction, fog, side panel line) and leaves the saved preferences alone (`artifacts/screenshot-daily.png`).
- Status: `npm run check` green (204 logic tests + smoke).

## 2026-12-13 – Career (v0.89.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.89.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (202 logic tests + smoke).
- Phase 37 (keeping score), third own improvement. Records keep only the best 8 scores and medals only feats; nothing told the player how they do over time – how many games they won, on which difficulty, whether they are on a roll. The career sums up every finished game; no rule, AI or victory condition changes.
- `CAREER` in `rules.js` (`keep` 200, `streakBanner` 2). In `game.js`: `careerEntry(state, when)` (pure; null while the game goes on) → game key, won, difficulty, size, turn, kills, losses; `cleanCareer` (junk dropped, one entry per game – a later result wins at the place the game was first finished – newest 200 kept); `addCareer(list, entry)` → `{ list, change: 'new' | 'updated' | 'same' | null }`; `careerSummary` (games, wins, losses, share won, current and best win streak in the order games were first finished, won–lost per difficulty, fastest victory per map size, kills and losses); `careerLines`, `careerBannerText` ("🔥 3 wins in a row!").
- UI (`main.js`): when a game ends its entry goes into localStorage (`game123-career`) next to the records and medals; "📜 Career" lines in the statistics between the records and the medals; the banner adds the streak. Help text updated.
- No state structure change (`state.version` stays 44), no rule or AI change.
- Tests: +1 logic (nothing during the game, pure entry, new / same / updated in place with the first date kept, totals, per difficulty, fastest per size, exact lines, streak through a replayed game, a defeat breaks it but the best stays, one win is no streak, junk, merge, difficulty fallback, cap keeps the newest, a real AI-vs-AI game). Smoke test: after the played-out game one stored entry for this game and the panel lines match `careerLines` (seen in `artifacts/screenshot-medals*.png`).
- Status: `npm run check` green (203 logic tests + smoke).

## 2026-12-12 – Medals (v0.88.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.88.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (201 logic tests + smoke).
- Phase 37 (keeping score), second own improvement. The score rewards one number; medals give concrete goals to aim for across games (win without losses, win fast, try a large map or Hard with fog). They only look at the finished game – no rule, AI or victory condition changes.
- `MEDALS` in `rules.js` (`keep` 30, thresholds `conqueror` 5, `warlord` 15, `legend` 5, eight kinds with icon, name, text). In `game.js`: `earnedMedals(state, player)` (pure; [] while the game goes on) – victory, swift (turn ≤ `scorePar`), flawless (won, 0 losses), conqueror (captures), warlord (kills), legend (best `hallOfFame` unit, alive or fallen), vast (won on a large map), iron (won on Hard with fog); `cleanMedals`, `addMedals(collection, state, when)` → `{ collection, fresh, again }` (each medal keeps the game keys that earned it, capped at 30, so a game finished again after going back adds nothing; the count goes on past the cap), `medalRows` (held first), `medalSummary`, `medalBannerText`.
- UI (`main.js`): at the game's end the medals go into localStorage (`game123-medals`) next to the records; the banner adds "🎖 New medal: Swift campaign!"; the statistics end with "🎖 Medals N of 8" – a grid of cards, held ones in gold (×N for several games), new ones of this game outlined, locked ones greyed with a 🔒 and what earns them. Help text updated.
- No state structure change (`state.version` stays 44), no rule or AI change.
- Tests: +1 logic (nothing during the game, pure, each medal and its threshold, par round inclusive, legend from a fallen hero, loser's medals, large map and no-fog, collection: fresh / again / same game adds nothing / unfinished game / key cap with the count going on, junk, row order, texts, a real AI-vs-AI game agrees with its stats). Smoke test: after the played-out game the stored medals match `earnedMedals`, the banner names them, 8 cards with the fresh ones marked and the heading count (`artifacts/screenshot-medals.png`, `artifacts/screenshot-medals-mobile.png`).
- Status: `npm run check` green (202 logic tests + smoke).

## 2026-12-12 – Final score and records (v0.87.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.87.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (200 logic tests + smoke).
- Phase 36 was done, so a new Phase 37 (keeping score), own improvement. A game ended with "Victory in turn N" and nothing to compare it with – no reason to try a harder difficulty or the same map faster. The score only adds up the end of the game; it changes no rule, the victory condition stays as it was.
- `SCORE` and `RECORDS` (`count` 8) in `rules.js`. In `game.js`: `scorePar`, `gameScore(state, player)` (pure; null while the game goes on) → total, base, parts and factors; `scoreLines` for the breakdown; `gameKey` (seed, difficulty, size, factions, fog, events, seasons); `recordEntry`, `cleanRecords` (junk and duplicates dropped, one entry per game with its best, best first, an equal score keeps the earlier one first), `addRecord` → `{ list, place, previous }`, `recordText`, `recordBannerText`.
- UI (`main.js`): when a game ends, its entry goes into localStorage (`game123-records`); the banner adds "🏅 Score 1104 – a new best!" / "– 3rd in your records." / "(your best on this map is 520)."; the statistics panel starts with the score and its breakdown and ends with "🏅 Your records" (this game's line in gold; the list also shows before a game ends). Going back after the end (earlier turns) and finishing again only replaces the entry when the score is better. Help text updated.
- No state structure change (`state.version` stays 44), no rule or AI change.
- Tests: +1 logic (no score during the game, par per size and custom size, exact points and breakdown lines on a won Hard game, pure, the loser's view never below 0, no speed points over par, Easy × no fog, an AI-vs-AI game consistent with its parts, records: first is a new best, a lower repeat is not kept and names the best, a higher one replaces it, limit 8 and order, 3rd place text, too low, ties, junk, texts, game keys). Smoke test: after the played-out game the banner shows the score as a new best, the statistics start with the score and its lines, localStorage holds the one record and the list marks it (`artifacts/screenshot-end.png`).
- Status: `npm run check` green (201 logic tests + smoke).

## 2026-12-11 – Map key (v0.86.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.86.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (199 logic tests + smoke).
- Phase 36 (finding your way), fourth own improvement. The map has gathered many drawn signs over the phases (stakes, beacons, sprouts, stumps, bridges, burning mines, ruins, "?" markers…) and their meaning was only in the long help text; nothing said what a sign does *now* (spring thaw, winter ice, the Forest Folk's cheaper forest).
- `MAP_KEY` in `rules.js` (order and names of 18 kinds). In `game.js`: `mapKey(state, viewer, origin)` (pure) → rows `{ id, name, text, count, spots }` – only explored land and only what the big map draws there (a ruin the viewer believes in, a pillaged resource, a last-seen marker), spots nearest to `origin` first; `mapKeyText` builds each meaning from the rule constants (terrain cost and defense with the viewer's faction, cover, charge, high ground, river cost by season or frozen, road, resources, pillage, farm, saplings, stockade, beacon, sightings); `mapKeySummary`.
- `render.js`: `drawKeySample(ctx, id, size)` draws one sample tile with the same painters as the map (terrain detail, road, river edge, bridge, resource, flames, ruin, farm, sprouts, stumps, stakes, beacon, ghost marker).
- UI: 🗺 header button and key `,` bring up the "Map key" panel (between Statistics and the Chronicle; hidden until asked for, folding it puts it away); each row has a 36 px drawn sample, name, meaning and "⌖ ×N"; ⌖ scrolls the map to the nearest one and pulses it, further presses step to the next ("⌖ 2/30"). Help text and `?` overlay updated.
- First tried as an always-present collapsed panel: the longer page let Playwright's button clicks scroll it, and several smoke steps that click precomputed map points missed. Keeping the panel hidden until asked for leaves the page as it was, so no existing smoke step needed changing.
- No state structure change (`state.version` stays 44), no rule or AI change.
- Tests: +1 logic (pure, order, only known land, exact terrain counts, a farm in unexplored land left out, field works, a last-seen marker, nearest first, exact meanings, spring/winter river, Forest Folk forest, pillaged resource, believed ruins per viewer, bridges, summary, `,` key). Smoke test: on the phone the panel is hidden until the header button, the rows match `mapKey` with drawn samples, ⌖ twice pings the 1st and 2nd nearest place with "⌖ 1/N", "⌖ 2/N", no sideways scroll, `,` puts it away (`artifacts/screenshot-mapkey.png`).
- Status: `npm run check` green (200 logic tests + smoke).

## 2026-12-11 – Cities panel (v0.85.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.85.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (198 logic tests + smoke).
- Phase 36 (finding your way), third own improvement. The army list helps find units, but there was no overview of cities: on a large map the player had to scroll around to find a neutral city worth grabbing, the enemy capital, or which own city is in trouble – and which unit is closest to any of them.
- `CITY_LIST` in `rules.js` (`reachTries` 3, `dangerRange` 3). In `game.js`: `cityList(state, viewer)` (pure) → `{ rows, counts }` – only cities on explored land (the same ones and owners the big map shows); own cities with income, garrison, visible enemies within 3, encirclement, unrest turns; others with owner, distance from the nearest own city, the garrison only while the tile is in sight (`undefined` = not known), and `cityReach` – an own unit standing in/next to the city (0) or, of the 3 own units nearest by tiles, the one whose known route reaches a gate tile in the fewest turns. `cityRowText`, `cityListText`. `planRoute`'s search is now a shared `routeSearch(state, unit, isGoal, …)` (no behaviour change; the multi-turn order tests still pass).
- UI: "🏰 Cities" panel between Army and Advisor (summary "1 yours · 1 enemy · 4 neutral"), the header's "Cities N / M" is now a button that opens it; own rows turn red when encircled or threatened; a click selects the city (and an own unit inside), scrolls the zoomed map there and pulses a ring. Worked out only when the game changes (~1–9 ms on a large map without fog). Help text updated.
- No state structure change (`state.version` stays 44), no rule or AI change.
- Test adjusted (not weakened): the take-aim smoke step clicked the archer again at coordinates computed before pressing the panel's Take aim button; with the new panel the side column is longer, the button press scrolled the page and the click missed. It now scrolls back to the top and finds the archer again before clicking (same checks).
- Tests: +1 logic (pure, only explored cities, own capital first with exact income/garrison, a threat, an explored-but-unseen enemy capital with unknown garrison and exact text, no-fog game: counts, order, every reach is a real route of that many turns to a gate, at the gates, no units → no way, exact texts). Smoke test: on the phone the header button opens the panel, every city is listed with the capital first and a route, a click on the farthest city selects it, the zoomed map shows it with a ring, no sideways scroll (`artifacts/screenshot-cities.png`).
- Status: `npm run check` green (199 logic tests + smoke).

## 2026-12-10 – Map pins (v0.84.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.84.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (197 logic tests + smoke).
- Phase 36 (finding your way), second own improvement. The player had no way to mark a plan on the map – where to strike next, a ford to hold, a dangerous pass – and on a large zoomed phone map such places were easy to lose.
- `PINS` in `rules.js` (`max` 6, kinds attack / hold / note / danger with name, icon, canvas glyph, colour). In `game.js`: `state.pins[player]` (`STATE_VERSION` 44, migration gives old games empty lists, `stateProblem` checks shape, map tiles, kinds, one pin per tile, the limit), `placePin` (explored tiles only → placed / changed / removed, or a reason), `pinsOf`, `pinAt`, `clearPins`, `carryPins` (going back keeps the player's notes), `pinText`, `pinTipText`, `pinLabel` ("★ Note · 2 tiles from Your Capital" – only cities on explored land are named). `minimapInfo` cells carry `pin`. `restartCheck` ignores pins when deciding whether the turn changed. No rule or AI reads pins.
- `input.js`: with `pinKind` set every tap is `{ type: 'pin' }` – no touch confirmation (another tap undoes it).
- UI: 📌 header button and key `.` toggle pin mode; a slim bar above the map says what a tap does (the panel is far below the map on a phone) with ✖ Done; the info panel becomes the pin panel (kind buttons, list with ⌖ that scrolls to and pulses the tile, "Take all away", Done); Esc leaves the mode. Pins are drawn as coloured drops with a drawn sign (no font) in the tile's top-left corner, a faint one under the mouse in pin mode, and on the minimap; the hover tooltip adds "📌 Your pin: …". Undo, restart turn and earlier turns carry the current pins over. Help text and `?` overlay updated.
- Tests: +1 logic (unexplored / off-map / unknown kind refused, place → change → remove with exact texts, per player, the limit, labels never name a city in the fog, minimap, save round trip, 6 kinds of damaged pins refused, migration from 43, carry is a copy, clear, a pin-only change has nothing to restart, no-fog game, pin taps in `decideTap`, `.` key). Smoke test: on the touch phone 📌 starts pin mode, a tap pins the unit's tile without selecting or moving, Note changes it, a tap takes it away, Done leaves the mode and the pin stays (`artifacts/screenshot-pins.png`).
- Status: `npm run check` green (198 logic tests + smoke).

## 2026-12-10 – Minimap (v0.83.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.83.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (196 logic tests + smoke).
- Phase 35 was done, so a new Phase 36 (finding your way), own improvement. On a phone the zoomed map shows only a corner of a large map at a time; finding a unit, the front or an unexplored edge meant scrolling around blind.
- `MINIMAP` in `rules.js` (`width` 150 CSS px, `fogDim` 0.45). In `game.js`: `minimapInfo(state, viewer)` (pure) → `{ cells, explored }` – per tile its terrain (null and nothing else on unexplored land), fog, territory owner, city owner, the owner of a unit the viewer sees there, a last-seen marker; `minimapText` ("Explored 64 % of the map" / "Whole map explored"), `minimapTarget` (minimap tap → big-map point, clamped). Cities on explored land show their owner exactly like the big map does (no new leak).
- `renderMinimap` in `render.js`: small hexes, territory tint, cities as squares, units as dots, grey dots for markers, a white frame around the part of the big map in view.
- UI: the zoom button and the minimap share a row (`.zoom-bar`); the minimap only shows while the map is zoomed on a narrow screen. It is rebuilt on every redraw (a few hundred tiles), scrolling the map only moves the frame; a tap or drag on it centres the map there. Help text updated.
- No state structure change (`state.version` stays 43), no rule or AI change.
- Tests: +1 logic (pure, a cell per tile, nothing told about unexplored land, fog flag, own units/city/territory, enemy capital and units in the fog hidden, a visible enemy shown, last-seen marker only on explored land, explored share, texts, no-fog game shows all, tap target scaling and clamping). Smoke test: on the touch phone the minimap appears with the zoomed map with its caption, a tap on its right edge scrolls the map fully right without page side-scroll (`artifacts/screenshot-minimap.png`).
- Status: `npm run check` green (197 logic tests + smoke).

## 2026-12-09 – Earlier turns (v0.82.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.82.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (195 logic tests + smoke).
- Phase 35 (keeping games), third own improvement. Restart turn only goes back to the start of the turn in progress; a battle lost two turns ago, or a defeat, could only be undone with a slot kept beforehand.
- `TURN_HISTORY` in `rules.js` (`count` 5). In `game.js`: `turnHistory(list, state, version, saved)` (pure; called whenever a turn checkpoint is taken – drops entries of another game, damaged ones and ones of this or a later turn, i.e. a branch the player went back from, adds the current turn as a slot record, keeps the last 5; nothing recorded on the AI's turn or after the game), `historyEntries` (newest first; while the game runs only earlier turns, after the game every kept turn), `rewindCheck` → `{ state }` (through `importGame`) or `{ reason }`, `historyText`. The same-game test of `restartCheck` is now a shared `sameGame` helper (no behaviour change).
- UI (`main.js`): the list lives in localStorage (`game123-history`, a JSON array; a full storage drops the oldest entries first). "Earlier turns – how they began" in the Saves panel above the slots, hidden when empty: "Turn 5 · 3 turns ago / 4 cities, 7 units, 23 gold" and "⟲ Back"; first press arms ("Go back?", 4 s, status line explains), second replaces the game (shared `adoptState` with file/slot loading, which also takes a new checkpoint). Help text updated. The list is rebuilt only on panel open, turn start and a rewind (not on every redraw, so clicks aren't lost).
- No state structure change (`state.version` stays 43), no rule or AI change.
- Tests: +1 logic (rolling limit and order, purity, entries/texts, exact state on going back and a fresh copy, branch dropped after going back, AI turn, turn in progress, another game, damaged text, a new game on the same map starts fresh, junk dropped, after a defeat). Smoke test: after a turn the start of turn 1 is listed, the first press only arms, the second goes back and empties the list, the next turn lists it again (`artifacts/screenshot-file.png`).
- Status: `npm run check` green (196 logic tests + smoke).

## 2026-12-09 – Restart turn (v0.81.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.81.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (194 logic tests + smoke).
- Phase 35 (keeping games), second own improvement. Undo (Z) only takes back a single move that revealed nothing; a turn that went wrong (a bad attack order, a wasted recruit) could only be fixed by keeping a slot before every turn. The game has no dice and the enemy's turn has already happened, so going back to the start of one's own turn only takes back the player's own decisions.
- In `game.js`: `turnCheckpoint(state, version)` (a save file of the state, null on the AI's turn or after the game), `restartCheck(text, state)` → `{ state }` (a fresh copy, loaded through `importGame`) or `{ reason }` – game over, not your turn, nothing kept, damaged, a checkpoint of another game (seed, difficulty, map size, factions) or turn, or nothing changed yet; `restartText` for the button.
- UI (`main.js`): the checkpoint is taken when control returns to the player after the AI's turn and move orders, when a game starts and when a game or slot is loaded (then a restart goes back to the loading moment); it is mirrored in localStorage (`game123-turnstart`), so it survives a reload – on page load a stale one is replaced by the current state. "⟲ Restart turn N" at the top of the Saves panel (disabled with the reason as tooltip), first press arms ("Restart? Press again", 4 s), second restores, clears undo and selection and says so in the status line. Key U (opens the Saves panel on the first press). Help text and `?` overlay updated. The button state is only worked out while the panel is open (~2 ms on a large map).
- No state structure change (`state.version` stays 43), no rule or AI change.
- Test adjusted (not weakened): the shortcut test used `u` as its example of an unbound key; U is now bound (every letter has a job now), so the example is `;` and `u` joins the "claimed exactly once" list.
- Tests: +1 logic (checkpoint is pure and carries the version; unchanged turn refused; after a move and spending the restored state is exactly the turn start, a fresh copy each time; no/empty/damaged checkpoint, another turn, another map, another difficulty, the AI's turn, game over; texts; U key). Smoke test: disabled before any change, first press arms without restoring, second restores with status line, U twice restores (`artifacts/screenshot-file.png`).
- Status: `npm run check` green (195 logic tests + smoke).

## 2026-12-08 – Save slots (v0.80.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.80.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (193 logic tests + smoke).
- Phase 34 was done, so a new Phase 35 (keeping games), own improvement – a break from combat mechanics. The browser held only one game (the automatic save); trying a risky plan or keeping a good position meant downloading a file.
- `SAVE_SLOTS` in `rules.js` (`count` 3). In `game.js`: `saveSummary(state)` (turn, winner, difficulty, map size, the player's faction, own cities/units/gold – nothing about the AI, so the slot list leaks nothing from the fog), `slotRecord` (a save file from `exportGame` plus the summary), `readSlot` (null for empty, `{ error }` for damaged, else saved time, game version and summary – worked out from the game when missing or garbled), `slotText`, `slotKey` (`game123-slot-N`). Loading goes through `importGame`, so slots are validated and migrated like files.
- UI: the "Save file" panel is now "Saves" with a slot list above the file buttons – "Turn 12 · Hard · Large map / Horde · 4 cities, 7 units, 23 gold · saved 8 Dec, 14:32", 💾 Keep and 📂 Load (disabled for an empty slot). Overwriting a full slot and loading ask for a second press within 4 s ("Overwrite?" / "Load?", gold outline, status line explains). A full storage is reported instead of failing silently. A large finished game is ~40 KB, so 3 slots fit easily.
- No state structure change (`state.version` stays 43), no rule or AI change.
- Test adjusted (not weakened): the smoke seasons check clicks the map by viewport coordinates right after the save-file section; the taller panel left the map scrolled off-screen, so the save section now closes its panel and scrolls back to the top after its screenshot.
- Tests: +1 logic (summary values and fog safety, record is pure and loads through `importGame`, read/round-trip, texts incl. won/lost/odd size/singulars, empty and 5 damaged slots, plain save file and garbled summary, slot keys). Smoke test: empty slot can't load, keep → label, load needs two presses and restores the game, overwrite needs two presses (`artifacts/screenshot-file.png`).
- Status: `npm run check` green (194 logic tests + smoke).

## 2026-12-08 – AI evasion (v0.79.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.79.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (192 logic tests + smoke).
- Phase 34, third own improvement – the AI's side of the gang-up warning. Its danger map only counted how many enemies reach a tile, so a unit heading for its goal often ended a move where two or three player units could finish it together.
- `DIFFICULTY.*.evade` (Easy false, Normal/Hard true) and `AI_FOCUS.maxEvades` 3, `AI_FOCUS.evadeTries` 4 in `rules.js`.
- In `ai.js`: `moveTowardsGoal` now ranks every tile (staying first, stable sort – with `evade` off it picks exactly what it picked before) and `safeChoice(state, unit, ranked, danger, know)` takes the first of the 4 best that isn't deadly: tiles the danger map gives fewer than 2 attackers pass at once, a foreign city is always worth it, the rest are priced with `moveExposure` (fatal with 2+ attackers → skipped); all deadly → the best one stays. `evadeGangUps(state, me, know, garrisons)` runs after hit-and-run and pursuit: up to 3 times `gangUpRisk` from the AI's side (garrisons skipped) → fortify when that alone saves it, else step to the refuge tile.
- Effect (8 AI-vs-AI medium games, 120 half-turns): units ending a turn after a plain move where the other side could destroy them together dropped from 53 to 17; most remaining exposed units are ones that struck this turn (the strike planner decides those). Win balance with evasion for one side only stays within noise (20 games: none 8 : 11, player 0 only 8 : 12, player 1 only 8 : 11, both 9 : 10), worst AI turn on medium about the same (~350–500 ms). Difficulty texts and help updated.
- No state structure change (`state.version` stays 43), no UI change.
- Test adjusted (not weakened): the take-aim test needs AI-vs-AI games in which an archer aims; with evasion the games on seeds 2 and 7 end sooner (25 and 27 half-turns) without an aim, so it now plays seeds 2, 7, 3, 5 (same checks: valid shots, valid state, at least one aim).
- Tests: +1 logic (an AI warrior with three player warriors two tiles off fortifies or steps back and is no longer deadly, a second call does nothing, a garrison / Easy / the player's turn → nothing changes; `safeChoice` skips a deadly best tile for a safe one, keeps it with a quiet danger map or when all tried tiles are deadly, always takes a foreign city; pure).
- Status: `npm run check` green (193 logic tests + smoke).

## 2026-12-07 – Gang-up warning (v0.78.0)
- Phase 34, second own improvement – the player's side of the AI focus fire. Move exposure showed the danger only for the end of a move the player was hovering; a unit already standing where three enemies could finish it got no warning unless it was badly wounded or a famous hero.
- `ADVISOR.gangMin` 2, `ADVISOR.gangTries` 5 and the advisor kind `gangup` (☠, order 2.1 – after the badly wounded, before the champion; red border) in `rules.js`.
- In `game.js`: `gangUpRisk(state, player, visible, explored, skip)` → `{ unit, exposure, refuge, fortify }` or null – own units that can move, haven't attacked, aren't in an own city and stand on a tile 2+ enemies threaten; a quick sum with each visible enemy's strike reach (cached once) picks the candidates, `moveExposure` confirms (deadly, 2+ attackers). Priciest unit first. `refuge`: the tiles in reach (explored, not a foreign city) ordered by threat count and move cost, at most 5 priced exactly with `moveExposure`, the first safe one wins, else the least damage. `fortify`: fortifying where it stands makes it not deadly. `gangUpText` → "Warrior (10/10 HP) could be destroyed next turn – 3 visible enemies together can deal −15 HP where it stands; pull it back out of their reach (✓ tiles when selected)." / "… to where they could deal at most −3 HP" / "… or fortify it where it stands (+25 % defense is enough)" / "no tile in reach is safer – cover it with other units or strike first". The badly wounded and champion hints' units are skipped (no double hint).
- Speed: worst ~35–55 ms for the warning on large AI-vs-AI boards (the first version priced every reachable tile: 260 ms). The advisor is recomputed only when the game changes.
- No AI change, no state structure change (`state.version` stays 43), no balance change. Help text updated.
- Tests: +1 logic (one enemy → none, three → flagged and pure, exposure equals `moveExposure`, refuge in reach and not deadly, exact text start, advisor tip with unit id and icon, fortify flag consistent, attacked unit / unit in own city / enemies in fog / other player's turn / game over → none, texts without a way out). Smoke test: three enemy warriors next to a lone warrior – the ☠ hint shows the exact text and a click selects the unit (`artifacts/screenshot-gangup.png`).
- Status: `npm run check` green (192 logic tests + smoke).

## 2026-12-07 – AI focus fire (v0.77.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.77.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (190 logic tests + smoke).
- Phase 33 was done, so a new Phase 34 (the enemy gangs up), own improvement. The player got a strike planner, a focus-fire hint and a one-button plan, but the AI still picked its targets unit by unit – its melee line-up only helped units already heading for the same enemy, and its archers often wounded one unit while the warriors hit another.
- `DIFFICULTY.*.focusFire` (Easy false, Normal/Hard true) and `AI_FOCUS.maxKills` 3 in `rules.js`. `strikePlan`, `carryOutStrikes` and `focusTarget` take an optional `exclude` (Set of own unit ids that must not take part) – no change for the player's calls.
- In `ai.js`: `focusExclude` (garrisons + wounded units with an enemy within 3 – they fall back) and `focusFire(state, me, know, garrisons)` – right after the danger map, up to 3 times: the AI's visible enemies → `focusTarget` → `carryOutStrikes`; each target tried once; returns the kills. The rest of the turn (line-ups, single strikes, goals) runs as before for everyone left.
- Balance (20 AI-vs-AI games, medium, 300 half-turns max, same seeds): without focus fire 8 : 11 (1 stalemate); focus fire only for player 0 → 10 : 9 (1); only for player 1 → 6 : 14 – a clear edge for the side that uses it. With both sides on, about 0.3 focus kills per half-turn. The human player's AI opponent on Normal/Hard is now noticeably sharper; Easy is unchanged. Difficulty texts in the new-game dialog say so.
- Test adjusted (not weakened): the road-building test needs AI-vs-AI games that build at least one road; with focus fire games on seeds 7 and 10 end earlier and build none, so it now plays seeds 7, 10, 1, 2 (same checks: roads only with the reserve left).
- No state structure change (`state.version` stays 43).
- Tests: +1 logic (two AI warriors destroy a player warrior and survive, nothing left → no change, a garrison or a badly wounded unit is kept out, a third unit steps in for the garrison and the garrison doesn't attack, Easy doesn't / Hard does, not on the player's turn, a real `runAITurn` destroys it, an unseen enemy is ignored).
- Status: `npm run check` green (191 logic tests + smoke).

## 2026-12-07 – Carry out the strike plan (v0.76.0, same run)
- Phase 33, third own improvement. With the plan on screen the player still had to click every move and every attack by hand, in the right order – easy to get wrong, and on a phone each needed two taps.
- In `game.js`: `carryOutStrikes(state, targetId, player, visible)` → `{ moved, struck, planned, destroyed, stopped }` or null (no plan, fewer than 2 needed strikes, not the player's turn). Every planned mover steps in first – spare ones too, because `strikeSequence` counts their flank (found by the test: without the spare flanker the kill fell 1 HP short) – then the needed strikes are made in order; a gone striker or one that can no longer reach is skipped, a gone target ends it, a strike that would now kill the striker when the plan said it wouldn't stops the rest. `carryOutText` → "Strike plan carried out: 2 of 2 strikes – the enemy Warrior is destroyed." (+ "; Warrior held back – the strike would now cost it its life").
- UI: "▶ Strike in this order (N)" under the ⚔ plan line of a selected enemy (only for 2+ strikes on your turn), key Q, banner line, animated through `afterAction`; help text and shortcut overlay.
- Test adjusted (not weakened): the keyboard test used Q as its example of an unbound key – now it checks Q → `strikePlan` and U as unbound.
- No AI change, no state structure change (`state.version` stays 43), no balance change.
- Tests: +1 logic (the same moves and attacks by hand give the same board, spare movers step in but don't strike, null cases, two adjacent warriors, a striker wounded on the way holds back with the exact text). Smoke test: after the focus-fire hint, the panel button kills the enemy and the banner says so.
- Status: `npm run check` green (190 logic tests + smoke).

## 2026-12-07 – Focus fire advisor (v0.76.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.76.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (188 logic tests + smoke).
- Phase 33 (coordinated attacks), second own improvement. The strike planner only helped once the player had clicked the right enemy; the advisor knew single sure kills but never pointed at a kill that needs two or three units together.
- `ADVISOR.focusMax` 3 and the `together` advisor kind (⚔, order 1.1, right after the sure kill) in `rules.js`. In `game.js`: `focusTarget(state, player, enemies, visible, skip)` → `{ target, plan, needed }` – for each visible enemy some 2+ ready own units could reach (moves on roads + range), the strike plan must be `enough` with 2–3 needed strikes and no needed striker falling to a counter; targets a single unit can finish (`skip`) are left to the sure-kill hint. Best: bounty, fewer strikes, pricier unit, fewer HP, lowest id. `adviseTurn` adds "Strike together: Archer, then Warrior can destroy the enemy Warrior (10 HP) this turn (move first, then strike) – select it to see the plan." with `targetId`.
- UI: a hint with `targetId` selects the enemy unit on click (`selectFromTip`), so the ⚔ plan line and the numbered pills show at once; gold border like the sure kill; help text.
- No AI change, no state structure change (`state.version` stays 43), no balance change. `adviseTurn` stays fast (worst 4 ms on large fogged AI games).
- Tests adjusted (not weakened): the new hint takes one of the three advisor slots, so two existing checks would lose the hint they look for – the trade-route test marks its own units as having attacked before looking for the trade hint, and the smoke advisor section does the same while it reads the recruit hint (restored right after).
- Tests: +1 logic (exact hint, target, tile, pure; the plan really destroys it; lone unit / single sure kill / dying striker / attacked unit → none; a mover gives "move first"; a hero with a bounty is preferred and named; other player's turn and game over). Smoke test: healed warriors next to a fresh enemy warrior – the hint shows, a click selects the enemy and the panel says "enough to destroy it" (`artifacts/screenshot-together.png`).
- Status: `npm run check` green (189 logic tests + smoke).

## 2026-12-07 – Strike order (v0.75.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.75.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (187 logic tests + smoke).
- Phase 32 was done, so a new Phase 33 (coordinated attacks), own improvement. It removes the strike planner's known approximation: each strike was priced alone, so a unit that had to move next to the target didn't flank it for the others, the counters ignored the target's wounds from earlier strikes, and "together" could add up strikes nobody needed after the kill.
- In `game.js`: `strikePlan` now ends with `strikeSequence` – on a copy of the units every planned mover steps onto its tile first, then step by step the best strike left (by the existing `strikeOrder`: kill, safe, best trade, …) is priced with `previewAttack` against the target as it is by then and applied (target HP, striker's counter, a fallen striker is removed so it no longer flanks). Each strike gets `order`, `spare` (after the kill) and `flank`; `damage`/`counter`/`kills`/`dies`/`kind` are the values at that point; `total` counts no more than the target's HP, `enough` = the target falls. `strikeText`: "Your strikes this turn, in this order: 1. Archer −4 HP after a move (flank +10 %), 2. Warrior −6 HP (destroys it, flank +10 %) – together −10 of its 10 HP, enough to destroy it (move first, then strike); 1 more unit isn't needed." – a single strike stays unnumbered.
- UI: the map pills carry the order ("2·−6") when 2+ strikes are needed; spare units get no pill; help text.
- Still not counted (noted in the code): the target's promotion mid-sequence and aimed shots fired at the movers on the way.
- No AI change (the AI already lines up its melee strikes), no state structure change (`state.version` stays 43), no balance change.
- Test adjusted (not weakened): the strike planner test expected the new fields, the numbered text, the second striker's counter against the wounded target, spare strikes after a sure kill, a total capped at the HP; the list-cap case now uses badly wounded archers so more than four strikes are really needed.
- Tests: +1 logic (three warriors two tiles away all step next to a spearman, every strike gets +20 % flank, playing the moves and attacks out in plan order deals exactly the planned damage and counters, pure, a lone strike unnumbered). Smoke test: two worn-out warriors next to the enemy archer – the panel shows "in this order: 1. …" (`artifacts/screenshot-strike-order.png`).
- Status: `npm run check` green (188 logic tests + smoke).

## 2026-12-07 – Strike planner (v0.74.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.74.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (186 logic tests + smoke).
- Phase 32 (understanding the fight), second own improvement. Clicking an enemy unit showed what *it* could do next turn, but to plan a kill the player had to select each own unit in turn and hover the target to learn who could reach it and how hard they would hit.
- `STRIKES.listMax` 4 in `rules.js`. In `game.js`: `strikePlan(state, target, player, visible)` → `{ strikes: [{ id, q, r, moved, cost, damage, counter, kills, dies, kind }], total, hp, enough }` – every own unit that hasn't attacked or force-marched tries its current tile and each tile of this turn's reach (not a foreign city) within range of the target, priced with `previewAttack` on a copy of the board with the unit standing there (a move drops fortification and counts for a charge); best tile per unit (kill, safe, best trade, more damage, staying, shorter move), then units take tiles best first and no tile is given twice. `strikeText` → "Your strikes this turn: Archer −4 HP after a move, Warrior −3 HP (takes −2) – together −7 of its 10 HP, enough to destroy it." (4 named, then "and N more"). Null for own units, unseen targets, outside the player's turn and after the game.
- UI: ⚔ line in the panel of a selected enemy unit (gold when together enough), a damage pill on each listed own unit coloured by `attackOutlook` (→ when it must move first), help text.
- Known approximation: `total` adds the strikes as if each were alone – flanks gained by the earlier strikers and aimed shots on the way aren't counted.
- No AI change, no state structure change (`state.version` stays 43), no balance change.
- Tests: +1 logic (null cases, pure, a standing warrior's exact strike and text, an archer moving into range priced by the ghost preview and really dealing it after `moveUnit` + `attack`, attacked/marched/no-move units left out, a sure kill and "enough", two warriors competing for one gate tile, the capped text, a real fogged AI-vs-AI game: strikes in range, reachable, distinct tiles). Smoke test: clicking the enemy archer shows the ⚔ line with an own archer's strike.
- Status: `npm run check` green (187 logic tests + smoke).

## 2026-12-06 – Combat breakdown (v0.73.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.73.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (185 logic tests + smoke).
- Phase 31 was done, so a new Phase 32 (understanding the fight), own improvement. The attack preview had grown to a dozen modifiers (rank, perks, type bonuses, flank, high ground, charge, sortie, terrain, fortify, inspiration, stockade, cover, city, walls, focus, river, wounds), but it only showed the result and a few of them – the player couldn't see *why* a fight came out as "costly", e.g. that a wounded attacker strikes weaker or that walls double a garrison.
- `COMBAT` in `rules.js` (`damage` 4, `counter` 3) – the formula constants that were hard-coded in `previewAttack` (same values, no rule change). `previewAttack` now also returns the raw `atk`, `def`, `counterAtk`, `counterDef`.
- In `game.js`: `combatBreakdown(state, attacker, defender)` → `{ attack, defense, damage, kills, counter }`, each side `{ unit, base, factors: [{ text, mult }], value }`, built in the same order as `attackPower`/`defenseValue`; bonuses the game sums (flank + high ground + charge + sortie; inspiration + stockade + cover) are one factor naming every part, so the product of the factors is exactly the preview's strength. The damages are taken from `previewAttack` itself, so a rounding edge can never make them disagree. `combatLines(bd)` gives the text: "Attack: Warrior 4 · Veteran +15 % · flank +10 % = 5.1", "Defense: …", "Counter: Warrior 4 · left with 5/10 HP −50 % = 2", "Defense vs counter: …" (only when something changes it), "Damage 4 × 5.1 ÷ 3 ≈ 7 · counter 3 × 2 ÷ 3 ≈ 2" / "destroys it, no counter" / "it can't strike back".
- UI: small grey lines under the attack tooltip (desktop) and under the touch attack confirmation; help text explains the formula. No AI change, no state structure change (`state.version` stays 43), no balance change.
- Tests: +1 logic (exact lines of a plain duel, no side effects; rank, drill, wounds, hills, fortify; flank + high ground summed; spearman vs horseman; river; kill and out-of-reach counters; forest cover; walls and fortress focus vs a warrior, a catapult ignoring them; every possible attack in 2 real AI-vs-AI games matches the preview exactly). Smoke test: the flank tooltip has the breakdown lines; on the phone the first tap on an enemy shows them without horizontal scroll (`artifacts/screenshot-breakdown-touch.png`).
- Status: `npm run check` green (186 logic tests + smoke).

## 2026-12-06 – Forest cover (v0.72.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.72.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (184 logic tests + smoke).
- Phase 31 (ranged tactics), third own improvement. Archers and catapults shot into forest as easily as into the open, so the woods gave no answer to a ranged line, and felling a forest cost nothing in protection against arrows.
- `COVER` in `rules.js` (`terrain` ['forest'], `defBonus` 0.25). In `game.js`: `coverBonus(state, unit, attacker)` (only against a ranged attacker, range > 1) and `givesCover(tile)`; `defenseValue` adds it next to the stockade and inspiration bonuses, so it applies to ranged attacks, an archer's counterattack against a melee attacker standing in forest and an aiming archer's shot (all go through `previewAttack`). `previewAttack` returns `cover` and `counterCover`; `unitSummary` notes "cover from arrows +25 %".
- UI: the attack preview says "🌲 target in cover" / "🌲 your cover blunts the shot back", the tile panel lists cover on forest tiles, help text.
- AI: no own code – its targeting, danger map and aim fear all use `previewAttack`, so they count the cover.
- Balance (20 AI-vs-AI games, Normal, 300 half-turns max): wins 8 : 11, 1 stalemate (before: 9 : 10, 1) – within noise.
- No state structure change (`state.version` stays 43). `package-lock.json` version caught up (was 0.70.0).
- Tests: +1 logic (no cover on plains, ranged vs melee in forest with the exact 1.25 defense ratio, catapult too, weaker counter at a covered attacker, real attack = preview, aimed shot into forest weaker, unit summary note).
- Status: `npm run check` green (185 logic tests + smoke).

## 2026-12-05 – Aim advisor (v0.71.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.71.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (183 logic tests + smoke).
- Phase 31 (ranged tactics), second own improvement. The AI aims with idle archers by itself (`wantsAim`), but the player had to spot the moment alone – an archer with nothing to shoot simply waited or fortified while the enemy walked up.
- `ADVISOR.aimRadius` 4 and the `aim` advisor kind (🎯, order 4.6, right after the stockade hint) in `rules.js`. In `game.js`: `aimPost(state, units, enemies)` → `{ unit, foes }` – an own archer that can aim right now (`canAim`), isn't marching or exploring, has no visible enemy within its range (it should shoot instead) and sees enemies within 4 tiles whose full-movement reach next turn includes a tile within its range; most such enemies first, then the lowest id. `adviseTurn` adds "Archer has nothing to shoot, but an enemy Warrior could walk within 2 tiles of it next turn – take aim, and the first to come takes a shot without striking back." and skips the unit already flagged as badly wounded or as an endangered champion. Only visible enemies count.
- Help text lists the new hint. No AI change, no state structure change (`state.version` stays 43), no balance change.
- Tests: +1 logic (hint with exact text, unit and tile; no side effects; enemy already in range, too far, can't move, archer already moved, marching, not an archer → none; the better of two archers wins regardless of list order; taking aim ends the hint; game over).
- Status: `npm run check` green (184 logic tests + smoke).

## 2026-12-05 – Take aim (v0.70.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.70.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (179 logic tests + smoke).
- Phase 30 was done, so a new Phase 31 (ranged tactics), own improvement. Archers could only act in their own turn, so a line of archers did nothing against an enemy walking up to it; holding ground with ranged units had no reward. Now an archer can take aim and shoot during the enemy's turn.
- `OVERWATCH` in `rules.js` (`types` ['archer'], `minHp` 1, `aiRadius` 4). In `game.js`: `aimProblem` / `canAim` / `takeAim` (ends the turn, keeps fortification, wakes from watch, drops orders; replayable `aim` event), `aimTiles`, `aimShots(state, unit, path, visible)` (each aiming enemy fires once at the first path tile in its range, damage = `previewAttack` on the unit standing there unfortified, never below 1 HP, so a move is never cut short and nobody dies mid-move), `aimWarning`, `fireOverwatch` called from `moveUnit` (replayable `overwatch` event, chronicle line). `endTurn` clears aims at the start of the owner's turn. Swaps don't trigger shots. A shot move can't be undone (two events). `canSentry` refuses an aiming unit.
- AI (`ai.js`): `holdCity` – a garrison archer with nothing to hit and an enemy within 4 aims instead of fortifying; `takeAims` after the main loop (and after winter camps) for archers that stood still with an enemy within 4; `aimPenalty` (AIM_FEAR 2 × HP share a shot would take) in `moveTowardsGoal` for the end tile of a move inside a visible aimed zone (only the end tile – an approximation).
- UI: 🎯 Take aim button (disabled with the reason) and Y key, panel line, "taking aim" in the unit tooltip, crosshair badge on aiming units, aim zones on the map (red for visible enemy aimers while an own unit is selected on your turn, amber for a selected own aimer), the move tooltip and touch confirmation say "🎯 An aiming archer shoots on the way: −N HP", arrow animation and floater, turn report "Your aiming archers hit N enemies on the move.", sounds, help text, shortcut overlay.
- Balance (20 AI-vs-AI games, Normal, 300 half-turns max): wins 9 : 10, 1 stalemate (before: 7 : 12, 1); 235 aims, 8 shots – the AI mostly steers clear of aimed zones, so an aim works as area denial as much as damage.
- State structure: `state.version` 43 (optional `unit.overwatch`, archers only), trivial migration; `stateProblem` validates it.
- Tests: +4 logic (who can't, aiming state and event, zone, the shot at the first tile in range with exact damage, warning text and fog filter, events/log/sound/undo/eventTiles/replay, turn report both sides, aim used up, validation and migration; own units pass, two archers and the 1 HP floor, game over, aims end at the owner's next turn; AI `wantsAim`/`takeAims`, `aimPenalty`, a restless-city garrison aims in a real AI turn; two AI-vs-AI games stay valid and aim). Smoke test: a warrior's move tooltip warns about an aiming enemy archer (`artifacts/screenshot-aim-warning.png`), an archer aims with the panel button, it is saved, panel and tooltip say so (`artifacts/screenshot-aim.png`).
- Status: `npm run check` green (183 logic tests + smoke).

## 2026-12-04 – Beacon advisor (v0.69.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.69.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (178 logic tests + smoke).
- Phase 30 (watch over the land), third own improvement. The AI picks good beacon spots by itself (`lightBeacons`), but the player had to find them alone, and the raid alert didn't watch beacons although AI raiders go for them.
- `ADVISOR.beaconNew` 8, `ADVISOR.beaconQuiet` 3 and the `beacon` advisor kind (🏮, order 5.7) in `rules.js`. In `game.js`: `beaconPost(state, units, enemies)` → `{ unit, reveals }` – an own unit that can light a beacon right now (`canBeacon`), not fortified, with no visible enemy within 3 tiles, whose fire would add 8+ tiles to the lasting watch (`beaconReveals`); the gold must leave `ADVISOR.buildReserve` (10); most new tiles first, then the lowest id; null without fog. `adviseTurn` adds "Archer can light a beacon near Your Capital (5 gold) – the fire would keep watch over 18 tiles your cities and beacons don't see."
- Raid alert: `raidThreat` also counts own beacons; the text says "… next to your beacon near X and can burn it down next turn" (after a stockade, before a farm – like `pillageKind`).
- Frequency (8 AI-vs-AI games with fog, 960 player turns, scratch script): the hint is among the top three in ~1 % of turns – rare, not nagging.
- Help text lists the new hint. No AI change, no state structure change (`state.version` stays 42).
- Tests: +1 logic (hint with exact text, unit and tile; no side effects; too poor, fortified, no moves, too little new land, no fog, enemy near → none; the better of two spots wins; lighting it ends the hint; raid alert next to a beacon, not for a scout). The desktop smoke screenshot shows the hint in the advisor panel.
- Status: `npm run check` green (179 logic tests + smoke).

## 2026-12-04 – Beacon alarm (v0.68.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.68.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (177 logic tests + smoke).
- Phase 30 (watch over the land), second own improvement. A beacon showed the land around it, but an enemy walking into its sight was easy to miss on a big map, and units on watch nearby slept on unless the enemy came within 2 tiles of them. Now the fire raises the alarm.
- In `game.js`: `beaconAlarms(state, player)` → `[{ q, r, cityId, enemies }]` for the player's beacons (by land holder) with enemy units within `beaconSight` (nearest first); the fire sees its whole radius, so nothing hidden leaks; nothing stored, empty after the game. `alarmText` ("🏮 The beacon near Oakford sees 2 enemies: Archer and Warrior."). `checkSentries` wakes a unit on watch within the fire's sight of an alarmed beacon with the new result `'beacon'` (+ `cityId`); the own-radius `'alert'` still comes first. `landHolder` now uses a small `landCity` helper (same answer, the city as well).
- UI: dashed red outline and a red "!" by the fire on alarmed own beacons (live while the enemy is there); the start-of-turn bar lists each alarm and "Warrior on watch was called to arms by the beacon near …"; the tile panel adds "🏮 alarm: an enemy in sight". Help text updated.
- No AI change (the AI already sees what its beacons see), no state structure change (`state.version` stays 42), no balance change.
- Tests: +1 logic (range incl. hills, order, texts, no side effects, enemy/own units, land changing hands, game over; sentries: woken by the fire, far one sleeps on, close one gets the usual alert, no fire → no wake, runOrders reports it – fails without the change). Smoke test: a sentry by a fire and an enemy 3 tiles off; after a real enemy turn the bar names the beacon and the woken sentry, the tile panel shows the alarm (`artifacts/screenshot-beacon-alarm.png`).
- Status: `npm run check` green (178 logic tests + smoke).

## 2026-12-03 – Beacon (v0.67.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.67.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (175 logic tests + smoke).
- Phase 29 was done, so a new Phase 30 (watch over the land), own improvement. With fog, the land between and around your cities went dark as soon as the units marched on; only a city watchtower helped, and only around the city. Now a unit can leave a lasting watch on the border.
- `BEACON` in `rules.js` (`gold` 5, `sight` 3, `razeGold` 2, `aiReserve` 16, `aiSpacing` 3, `aiMinNew` 8, `aiRaid` 0.96). In `game.js`: `tile.beacon = true`; `landHolder` (territoryOwner without building the whole territory map – `visibleTiles` runs often; a test checks both agree on every tile), `beaconSight` (+1 on hills), `watchTiles` (what cities and beacons see – split out of `visibleTiles`), `canBeacon` / `lightBeacon` (own land, not a city, ruin or stockade; ends the turn; explores at once; replayable `beacon` event), `beaconReveals` (tiles the fire adds to the lasting watch – units don't count, they march on). `canStockade` refuses a beacon tile (one field work per tile).
- Razing: `canPillage` / `pillageKind` know an enemy beacon ('beacon' after 'stockade', before a farm); `razeBeacon` for +2 gold; the `pillage` event carries `beacon`; the enemy turn report says "A beacon of yours was burnt down." and counts as bad news.
- AI: `lightBeacons` – with gold above the reserve and fog, one unit a turn (not fortified, no visible enemy within 3) on the edge of its land (2 tiles from its cities), 3+ tiles from its own beacons, where the fire watches 8+ new tiles; the all-seeing Hard AI doesn't bother. `pillageGoals` adds empty player beacons in sight (weight 0.96).
- UI: pole with an iron fire basket and a flame at the tile's edge, "🏮 Light beacon (5 gold)" button (tooltip counts the newly watched tiles) and J key, "🔥 Burn beacon (+2 gold)" for raiders, tile panel line, floater, build sound, help text, shortcut overlay.
- Balance (20 AI-vs-AI games, Normal, 300 half-turns max): wins 7 : 12, 1 stalemate (before: 7 : 13, 0); 43 beacons lit, 5 burnt.
- State structure: `state.version` 42 (optional `tile.beacon`), trivial migration; `stateProblem` validates it (and rejects a beacon together with a stockade).
- Test adjusted (not weakened): the planting test's AI-vs-AI games need one game where a planted forest grows; beacons change seed 22's course, so it now uses seed 20 (same assertions).
- Tests: +2 logic (lighting, gold, replay, log, key, sound, the watch stays without the unit and flips with the city, hills, one field work per tile, saves/migration/validation; who can't, too poor; razing before a farm, replay, report; AI raid goal; the AI lights one, keeps its reserve, not when all-seeing, not next to its city, not with an enemy near). Smoke test: with fog a warrior lights a beacon with the panel button – gold, chronicle, the watched land stays visible after the warrior is gone, tile panel (`artifacts/screenshot-beacon.png`).
- Status: `npm run check` green (177 logic tests + smoke).

## 2026-12-03 – AI stockade raids (v0.66.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.66.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (174 logic tests + smoke).
- Phase 29 (holding the land), third own improvement. The AI burnt a player stockade only when one of its units happened to stand on it; it never went for one, so a line of empty palisades in the player's land was safe – unlike farms and mines, which its raiders seek out.
- `STOCKADE.aiRaid` 0.97 in `rules.js`. `pillageGoals` in `ai.js` now also offers an enemy stockade in sight (never one remembered from the fog – it may have been burnt or built since), within the raid detour (4 tiles), with no unit on it: a manned stockade is the enemy-unit goal's business, attacking the defender, not a raid. The weight is above resources (0.95) and farms (0.9) because a stockade burns first (`pillageKind`) and denies the defenders their cover. As with farms, a raider that walks onto it burns it at the start of its next turn (pillage needs a move left).
- Help text: the stockade paragraph warns that AI raiders go for empty stockades.
- Balance (20 AI-vs-AI games, Normal, 300 half-turns max, my scratch script): wins 7 : 13, 0 stalemates (without the change 6 : 13, 1); stockades burnt (seen in the capped chronicle) 4 instead of 1.
- No state structure change, no UI change beyond the help text.
- Test adjusted (not weakened): the planting test's AI-vs-AI games need one game where a planted forest grows; seed 12 did that before, but the raids change its course, so it now uses seed 22 (same assertions: 7, 13, 22 plant 6 saplings, 2 grow).
- Tests: +1 logic (a visible empty player stockade is a goal with the top raid weight; not in the fog, not when manned, not the AI's own; a real AI turn: a raider with one step left walks onto the stockade rather than toward the capital's siege gates – fails without the change).
- Status: `npm run check` green (175 logic tests + smoke).

## 2026-12-02 – Stockade advisor (v0.65.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.65.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (173 logic tests + smoke).
- Phase 29 (holding the land), second own improvement. The AI already raises stockades where it faces the enemy, but the player had to notice the chance alone, and the raid alert didn't watch stockades even though raiders burn them first.
- `ADVISOR.stockadeThreats` 2 and the `stockade` advisor kind (🪵, order 4.5) in `rules.js`. In `game.js`: `stockadeHolder(state, units, threats)` – the own unit that can raise a stockade right now (`canStockade`, gold included) on a tile 2+ visible enemies (or known walls) could strike next turn (`threatTiles`); most threatened first, then the lowest id. `adviseTurn` adds "Warrior holds the line within reach of 2 enemies – raise a stockade there (6 gold) for +25 % defense." and skips the unit already flagged as badly wounded or as an endangered champion (they should pull back, not dig in).
- Raid alert: `raidThreat` also counts own stockades; the text says "… next to your stockade near X and can burn it down next turn" (a stockade burns before a farm or resource, like `pillageKind`).
- Help text lists the new hint. No AI change, no state structure change.
- Tests: +1 logic (no enemy / one enemy → no hint, two → hint with text, unit and tile; too poor, already sheltered, no moves, wounded, outside own land → none; raising it ends the hint; a raider next to the stockade is flagged).
- Status: `npm run check` green (174 logic tests + smoke).

## 2026-12-02 – Stockade (v0.64.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.64.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (170 logic tests + smoke).
- Phase 28 was done, so a new Phase 29 (holding the land), own improvement. Units in the open could only dig in (fortify, lost on the first move) – there was no way to prepare a line between cities. Now a unit can build a lasting field work.
- `STOCKADE` in `rules.js` (`gold` 6, `defBonus` 0.25, `razeGold` 2, `aiReserve` 14, `aiThreat` 3). In `game.js`: `tile.stockade = true`; `stockadeShelters` (a stockade on a non-city tile of the unit owner's territory – so it serves whoever holds the land and changes sides with the city), `stockadeBonus` (0 against siege engines), `canStockade` / `buildStockade` (own territory, not a city or a ruin, ends the turn, replayable `stockade` event). `defenseValue` adds the bonus (so the threat overlay, move exposure, outlook badges and the AI see it), `chargeBonus` is 0 against a sheltered unit, `previewAttack` returns `stockade`, `unitSummary` notes it.
- Razing: `canPillage` / `pillageKind` know an enemy stockade ('stockade' goes before a farm or resource – it shelters the defenders); `razeStockade` removes it for +2 gold; the `pillage` event carries `stockade` for replay; the enemy turn report says "A stockade of yours was burnt down."
- AI: `raiseStockade` – with gold above the reserve, one unit a turn that stays put in own land (hasn't attacked, moves left) with a visible enemy within 3 tiles raises one (most enemies near first, then better cover). AI units standing on a player stockade burn it (the existing pillage step).
- UI: ring of sharpened stakes with a gate on the tile, "🪵 Raise stockade (6 gold)" button and O key, "🔥 Burn stockade (+2 gold)" for raiders, tile panel line, "stockade +25 %" in the unit tooltip, attack preview "· target behind a stockade (defense +25 %)", floater, build sound, help text, shortcut overlay.
- Balance (20 AI-vs-AI games, Normal, 300 half-turns max): wins 6 : 13, 1 stalemate (without stockades 6 : 14, 0); 71 stockades raised, 8 burnt – strength-neutral.
- State structure: `state.version` 41 (optional `tile.stockade`), trivial migration; `stateProblem` validates it.
- Test adjusted (not weakened): the breach test asserted `STATE_VERSION === 40`; it now checks `>= 40`, since the version moved on with stockades.
- Tests: +3 logic (build, gold, replay, log, key, sound, shelter +25 %, preview, no charge, catapults ignore it, only for the land's owner and flips with the city, saves/migration/validation; who can't, too poor, the AI's reserve and enemy condition; razing before a farm, replay, report, scouts can't, a real AI turn burns the player's). Smoke test: a warrior raises a stockade with the panel button – gold, chronicle, tooltip (`artifacts/screenshot-stockade.png`); the "Same map again" comparison ignores stockades.
- Status: `npm run check` green (173 logic tests + smoke).

## 2026-12-01 – Breach (v0.63.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.63.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (168 logic tests + smoke).
- Phase 28 (sieges) was done; I added one more own improvement to it. Catapults only ignored walls for their own strike, so walls kept shielding the garrison against everyone else and kept shooting. Now a catapult opens the way for the rest of the army.
- `BREACH` in `rules.js` (`turns` 3, `aiBreach` 2). In `game.js`: `cityBreach`, `wallsStand` (walls built and not breached), `breachesWalls`, `breachText`, `mendWalls`. A siege engine striking a unit in its own walled city sets `city.breach = 3` (also when the garrison falls; another hit restarts the count, logged only the first time). `cityDefenseMult`, the wall volley, the threat overlay and move exposure use `wallsStand`. At the start of the owner's turn (`endTurn`, after `calmCities`) the breach drops by 1 and emits a replayable `breach` event; at 0 the walls are mended (chronicle, banner, `repair` sound). A captured city keeps the hole. `previewAttack` returns `breach`, the attack event carries it for replay.
- AI: `scoreAttack` adds `BREACH.aiBreach` when a catapult hit would open walls that still stand.
- UI: attack preview "· 🧱 breaches the walls for 3 turns", a "🧱 walls breached" floater, the wall rim on the tile gets a gap with rubble and a crack, city panel and tooltip line "🧱 Walls breached: no wall defense, no volley · mended in N turns", unit tooltip "city with breached walls", banner "The walls of … are mended."; help text.
- Balance (20 AI-vs-AI games, Normal, 300 half-turns max): wins 7 : 12, 1 stalemate (before: 6 : 14); breaches are rare in AI games (AI catapults seldom reach walled cities), so it mostly matters for the player's sieges.
- State structure: `state.version` 40 (optional `city.breach`), trivial migration; `stateProblem` validates it.
- Tests: +2 logic (only catapults vs a garrison in its own walled city, preview, attack and replay, breach with a killed garrison, defense without walls, no volley, threat overlay, texts, restart without a second log, countdown only on the owner's turns with replayed events, mended, sounds, validation, migration; AI score difference and a real AI turn breaching the player's walls). Smoke test: a catapult's attack tooltip names the breach, the attack opens the walls, city panel and tooltip show it (`artifacts/screenshot-breach.png`).
- Also: `package-lock.json` version brought in line with `package.json` (it was left at 0.61.0).
- Status: `npm run check` green (170 logic tests + smoke).

## 2026-12-01 – Sortie (v0.62.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.62.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (166 logic tests + smoke).
- Phase 28 (sieges) was done; I added one more own improvement to it. A garrison trapped in a ring had no answer of its own – only units from outside could break it. Now it can break out.
- `SIEGE.sortie` 0.25 and `SIEGE.aiSortie` 3 in `rules.js`. In `game.js`: `sortieBonus(state, attacker, defender)` – an attacker standing in its own encircled city striking one of `encirclers` gets +25 % attack (not from outside, not against units outside the ring, not once a gate is open); `previewAttack` adds it next to flank/high ground/charge and returns `sortie`, so `attack`, the outlook badges and the AI all use it. `siegeText` adds "· a sortie hits the ring with +25 % attack" when an own unit is inside. The advisor's break-the-ring hint says "… in a sortie (+25 %)" when the striker is the garrison.
- AI: `scoreAttack` (now exported for the test) adds `SIEGE.aiSortie` for a sortie, so a garrison prefers the ring over other targets.
- UI: attack preview label "· sortie +25 %"; help text.
- Balance (20 AI-vs-AI games, Normal, 300 half-turns max): wins 6 : 14 with and without sorties – strength-neutral.
- No state structure change.
- Test adjusted (not weakened): the encirclement test's exact `siegeText` checks now end with the sortie note, because the garrison it places inside can sortie.
- Tests: +2 logic (bonus only inside the own encircled city against the ring, archer too, not from outside, not after a gate opens, not for an enemy unit; preview vs no bonus, the attack deals the preview damage, siege text, advisor text, AI score; a real AI turn: the garrison strikes a besieger). Smoke test: a garrison in the encircled city shows "sortie +25 %" in the attack tooltip (`artifacts/screenshot-sortie.png`).
- Status: `npm run check` green (168 logic tests + smoke).

## 2026-11-30 – Siege planner (v0.61.0)
- Same run as encirclement, so no extra version bump (v0.61.0).
- Phase 28 (sieges), third task. The ring rule (3 units, every gate covered) is easy to state but hard to see on the map – which tile does the next unit need? Now the game shows it.
- In `game.js`: `gateSpots` moved here from `ai.js` (the AI re-exports it, so both use the same answer); `siegePlan(state, city, player, visible)` → `{ encircled, at, gaps, need, spots, closing }`, null for own/neutral cities or when any tile around the city is out of sight (so a gap in the fog isn't given away); `siegePlanText`.
- Advisor: new `ring` hint (⛓, after capture): a unit of the player not yet at the gates that can reach a tile closing a ring one unit short.
- UI: selecting an enemy city draws a dashed steel outline with a chain badge on the best next tiles; the city panel line "⛓ Siege: 2 units of yours at the gates – one more on a marked tile closes the ring" (or how many gates are still open); help text.
- No AI change. No state structure change.
- Tests: +1 logic (plan for nobody / two side by side / closed, own and neutral cities, fog, texts, the advisor names a far horseman and the ring closes when it moves there, no hint afterwards). Smoke test: two warriors at the gates of a garrisoned AI city, the panel line after selecting it (`artifacts/screenshot-siege-plan.png`).
- Status: `npm run check` green (166 logic tests + smoke).

## 2026-11-30 – AI sieges (v0.61.0)
- Same run as encirclement, so no extra version bump (v0.61.0).
- Phase 28 (sieges), second task. The AI already stood next to garrisoned cities, but on whichever tile it reached first, so rings closed only by chance; and it didn't care about its own cities being encircled.
- In `ai.js`: `siegeGoals` – for a melee unit within `SIEGE_DETOUR` (5) of a known, seen enemy city with a garrison (an empty one is simply taken) and not yet encircled: goals on `gateSpots` (the free tiles around the city that leave the fewest gaps once one more unit stands there – pure, tried on a shallow copy), or a hold goal on its own tile when it already stands next to the city. `reliefGoals` – near an own encircled city (`RELIEF_DETOUR` 5) the besiegers become attack goals and the free tiles around it move goals (w 1.4).
- Why a bonus: every tile next to the garrison already scored 0 through the "enemy" goal, so plain goals changed nothing (verified: identical games). Goals may now carry a `bonus` added when the unit stands exactly where the goal wants it (`SIEGE_BONUS` 0.3 – just above the hills terrain bonus), which picks the right gate.
- Balance: new AI vs the previous one (30 maps × both sides): 29 : 30, 1 stalemate – strength-neutral. AI-vs-AI (30 maps): rings 46 → 53, starvations 5 → 6.
- No state structure change.
- Tests: +2 logic (gate spots, pure; hold goal; a horseman picks the closing gate of two – fails without the bonus; no goals for archers, far units, unseen garrisons, empty and neutral cities, encircled cities; relief goals and a relief move breaking the ring).
- Status: `npm run check` green (165 logic tests + smoke).

## 2026-11-30 – Encirclement (v0.61.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.61.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (160 logic tests + smoke).
- Phase 27 was done, so a new Phase 28 (sieges), own improvement. Standing next to a city only halted its growth; there was no way to wear a strong garrison down short of assaulting it. Now a ring of units starves a city.
- `SIEGE` in `rules.js` (`minUnits` 3, `starve` 3). In `game.js`: `encirclers`, `cityEncircled`, `siegeGaps` (open gate tiles and units still needed – for the planner task), `siegeTurns`, `starveIn`, `siegeText`, `starveCities`. An encircled city pays nothing (`cityIncomeParts`; the treasury counts it as lost ⛓), its garrison doesn't heal (`turnHeal`, so the forecast, rest spot and the AI's healing retreat all know it; forecast reason 'siege'). At the start of the owner's turn (after calming, before growth and income) the ring count rises; at 3 the city loses a size (size 1 is spared) and the count restarts; a broken ring resets it. A replayable `siege` event (count, starvation, lifted) and chronicle lines; capture clears the count.
- Advisor: new `siege` hint (⛓, right after an unguarded city): a unit that can strike a besieger and survive (a kill first), else one that can step onto a free tile next to the city.
- UI: iron chain ring around the tile (only when the whole ring is in sight), "⛓ Encircled: no income, the garrison can't heal · starves in N turns" in the city panel and tooltip (own cities, and enemy cities with the ring in sight), trade line "once the ring is broken", banner news when a city of yours is encircled, starves or is freed, sounds, help text.
- No AI change yet (next task). Balance (30 AI-vs-AI games, default settings, 300 half-turns max): wins 13 : 17, 0 stalemates (before 12 : 15, 3); 46 rings, 5 starvations, 16 rings broken.
- State structure: `state.version` 39 (optional `city.siege`), trivial migration; `stateProblem` validates it.
- Tests: +3 logic (ring geometry incl. gaps, three in a row, an own unit outside, impassable tiles, neutral; income/ledger/heal/forecast; starvation over real end turns with replay, sounds, saves, size 1, broken ring, capture, validation, migration; advisor striker / runner / city). Smoke test: three AI warriors around a player city – panel, tooltip and advisor (`artifacts/screenshot-siege.png`).
- Status: `npm run check` green (163 logic tests + smoke).

## 2026-11-30 – Army recovery (v0.60.0)
- Same run as the rest spot, so no extra version bump (v0.60.0).
- Phase 27 (recovery), own improvement, fourth task. After a battle the player had to click every unit to learn how long it needs to recover; the army list showed only HP.
- In `game.js`: `armyOverview` rows carry `healIn` (the healing forecast's turns to full where the unit stands, 0 healthy, null not soon) and the overview a `recovery` summary `{ wounded, longest }`.
- UI: a small green "✚ 3" under the HP of a wounded unit in the army list (tooltip "Fully healed in 3 turns if it rests there", "–" when not soon), "· 2 wounded" in the panel summary (visible even when it is closed), help text. Rest spots aren't computed for the list – it is redrawn on mouse moves and that search is heavier.
- No AI change. No state structure change (`state.version` stays 38).
- Tests: the army overview test (now async) checks `healIn` against `healForecast`, the recovery summary, a frost-slowed unit in winter. Smoke test: the army panel counts the wounded warrior and shows its turns under the HP (`artifacts/screenshot-army-heal.png`).
- Status: `npm run check` green (160 logic tests + smoke).

## 2026-11-30 – AI healing retreat (v0.60.0)
- Same run as the rest spot, so no extra version bump (v0.60.0).
- Phase 27 (recovery), own improvement, third task. A wounded AI unit retreated by distance from enemies, terrain and "own city +10" only – it happily fell back into the wild, and in winter into the frost. Now it uses the same healing rules as the player's forecast.
- In `game.js`: `restHp(state, unit, q, r, turns)` – HP after resting `turns` own turns on a tile (after moving there; seasons round by round; pure). In `ai.js`: the retreat is split into `retreatScore` (exported, unchanged terms plus `(restHp − hp) × HEAL_RETREAT.weight`) and `retreatTile`; `HEAL_RETREAT = { turns: 2, weight: 1.5 }`. An infirmary city, own territory over the wild and keeping out of the frost all follow from it.
- Balance (new AI vs. the previous one, 30 maps × both sides): 27 : 28, 5 stalemates; weights 0.75 and 3 gave 29 : 27 and 28 : 28 – strength-neutral, it only makes the retreat sensible. AI-vs-AI (40 maps, default settings): 15 : 20, 5 stalemates (before 15 : 22, 3).
- Test change, explained: the planting test needs AI games where a forest grows; with the new retreat seed 16 no longer gets there, so it uses seed 13 (8 planted, 6 grown). No assertion was weakened.
- No state structure change (`state.version` stays 38).
- Tests: +1 logic (`restHp` staying, into the capital, home tile vs. wild, 0 turns, cap at full HP, equals `turnHeal` for one turn, pure; the retreat score difference between a home and a wild tile is exactly the healing term, also with winter frost; `retreatTile` picks the best scoring reachable tile).
- Status: `npm run check` green (160 logic tests + smoke).

## 2026-11-30 – Rest spot (v0.60.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.60.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (158 logic tests + smoke).
- Phase 27 (recovery), own improvement, second task. The healing forecast tells how a unit heals where it stands, but not whether a step elsewhere would be better – and moving costs the turn's healing except in an own city, so the answer isn't obvious. Now the game shows it.
- `REST_SPOT` in `rules.js` (`limit` 10 turns of look-ahead per tile). In `game.js`: `restSpot(state, unit, visible, explored)` – every free, explored tile in reach (not a foreign city) is judged by `healForecast` after moving there; tiles where the visible enemies' hits would reach the HP the unit has after this turn's healing are skipped (the enemy strikes after the heal); ranked by turns to full, then HP now, then exposure damage, then move cost; returned only when it beats staying. `restText` ("✚ Better rest in reach: Your Capital – fully healed in 2 turns (3 turns if it stays here)").
- UI: dashed green outline with a ✚ badge at the top-left of the tile while a wounded own unit is selected (canvas), panel line, help text. The advisor's badly-wounded hint now says "pull it back to rest in Brookby (fully healed in 2 turns)" when the spot is an own city.
- One version bump for this run (v0.60.0), the other tasks of the run are logged under it.
- No AI change. No state structure change (`state.version` stays 38).
- Tests: +1 logic (capital beats home territory with exact numbers, pure, agrees with the forecast; healthy / no moves / not its turn / city occupied / no gain give null; wording of all cases; wild → own territory 5 vs 8 turns; fog skips unexplored tiles, an unseen enemy doesn't count; a horseman makes the capital deadly even after healing; advisor names the capital; through a fogged AI game every suggestion is reachable, free, not deadly and no slower). Smoke test: the existing healing scenario also checks the rest line in the panel (`artifacts/screenshot-rest.png`).
- Status: `npm run check` green (159 logic tests + smoke).

## 2026-11-30 – Healing forecast (v0.59.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.59.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (157 logic tests + smoke).
- Phase 26 was done, so a new Phase 27 (recovery), own improvement. Healing has many rules by now (city +3, infirmary, own territory +2, elsewhere +1, nothing after a move except in an own city, medic perk, winter frost, winter camp), and the player had to know them all to plan where a wounded unit should rest. Now the game tells.
- `HEAL_FORECAST` in `rules.js` (`limit` 12 turns of look-ahead). In `game.js`: `turnHeal(state, unit)` → `{ heal, frost, hp }` – the end-of-turn healing, now the single source `endTurn` uses (behaviour unchanged); `healAt(state, unit, q, r)` – the same after moving to a tile (moved, no longer fortified; pure, shallow view); `healForecast(state, unit)` → `{ now, turns, hp, max, reason }` – this turn's change and the own turns of rest until full HP (each turn in its own round, so a coming winter counts; null beyond the look-ahead); `healText`.
- UI: green "✚ +2 HP at the end of the turn · fully healed in 3 turns if it rests here" line in the panel of a wounded own unit (the winter frost line replaces it outside home; nothing after the game), "✚ heals +3 HP here at the end of the turn" / "❄ −1 HP frost here …" in the move tooltip and the touch confirmation, help text.
- It ignores enemies (an attack or plague can change it) – it is a plan for resting.
- No AI change. No state structure change (`state.version` stays 38).
- Tests: +1 logic (city, territory, moved, outside home with exact numbers; pure; the forecast matches real end turns – HP after the first turn and full exactly at the forecast turn; medic +1 and the one-turn wording; `healAt` into a city vs. a plain tile; winter frost, look-ahead limit, winter camp, autumn into winter). Smoke test: a wounded warrior next to the capital shows the forecast in the panel and hovering the capital says it heals there (`artifacts/screenshot-heal.png`).
- Status: `npm run check` green (158 logic tests + smoke).

## 2026-11-30 – Enemy reach (v0.58.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.58.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (156 logic tests + smoke).
- Phase 26 (reading the battlefield), own improvement, third task. The threat overlay (T) shows the sum of all enemies and the move exposure shows one tile at a time, but there was no way to ask "what can *this* enemy do next turn?" – clicking an enemy only showed its stats.
- In `game.js`: `enemyReach(state, unit, viewer, visible, explored)` → `{ moves, strikes, targets, cities }` – tiles it could move to with full movement (the shared `searchMoves`, own tile excluded), tiles it could strike (the shared `strikeReach`, so it equals the threat overlay of that one unit), the viewer's units on strike tiles with the preview damage at full moves (could-fall ones first, then hardest hit) and the viewer's cities among its moves; only explored tiles, null for own units or ones the viewer can't see. `reachText` ("Next turn it can move to 6 tiles and strike 1 of your units: Warrior −4 HP; it could walk into Brookby.").
- UI: with a visible enemy selected the map shades its moves orange, the strike-only tiles get a dashed red edge, threatened own units a red dashed ring (all drawn in canvas); "👣 …" line in the unit panel (orange when it threatens something, red when a unit could fall); help text.
- It is an estimate like the exposure badge: the enemy is counted at full HP from where it stands, without charges or flanks.
- No AI change. No state structure change (`state.version` stays 38).
- Tests: +1 logic (own unit null, pure, moves = reachable at full movement, strikes = threat overlay of the unit, targets sorted with exact preview damage and fatal flag, text, walk-in city vs. a garrison, fog: unseen enemy null, unexplored tiles left out; through a fogged AI game every visible enemy's reach lies within the threat overlay and the explored land). Smoke test: clicking the visible enemy archer selects it and the unit panel shows the reach line (`artifacts/screenshot-reach.png`).
- Status: `npm run check` green (157 logic tests + smoke).

## 2026-11-29 – Move exposure (v0.57.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.57.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (155 logic tests + smoke).
- Phase 26 (reading the battlefield), own improvement, second task. The attack outlook tells what an attack is worth, but where to *stand* still needed the threat overlay (T) – which counts reach, not damage, and doesn't know that moving drops a fortification or that the unit itself blocks enemy paths. Now every move this turn shows what waits on the target tile.
- `EXPOSURE` in `rules.js` (kinds safe / exposed / deadly with icon and colour). In `game.js`: the per-enemy reach of `threatTiles` is now the shared `strikeReach` (no behaviour change); `moveExposure(state, unit, q, r, visible, explored)` puts the unit on the tile (no longer fortified if it moved) in a shallow view of the state and lists each visible enemy that could strike it there next turn with the preview damage at full moves (hardest first), plus the volleys of known enemy walled cities next to the tile; `damage` is the sum, `fatal` when the enemies' hits alone reach the unit's HP (a volley never kills). `exposureText` ("⚠ 2 enemies can strike here next turn (up to −7 HP, could be destroyed)").
- UI: a small disc at the bottom-right of the path's end (green ✓ / orange or red with the count; only for moves this turn, not multi-turn orders), the move tooltip line (with the zone-of-control line when both apply), the touch move confirmation, help text.
- It is an estimate: each enemy is counted from where it stands at full HP, without charges or flanks, and the hits are simply added up.
- No AI change (the AI has its own danger map). No state structure change (`state.version` stays 38).
- Tests: +1 logic (safe tile, archer reach with exact preview damage, pure, fog, fatal, two attackers sorted and summed, fortification kept only by staying, wall volley alone not fatal, kinds have icons/colours, in a real game without fog the exposure where a unit stands equals the threat overlay count every turn). Smoke test: hovering a tile next to a warrior with an archer 3 tiles away shows "1 enemy can strike here next turn" (`artifacts/screenshot-exposure.png`, close-up `screenshot-exposure-badge.png`).
- Status: `npm run check` green (156 logic tests + smoke).

## 2026-11-29 – Attack outlook (v0.56.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.56.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (154 logic tests + smoke).
- Phase 25 was done, so a new Phase 26 (reading the battlefield), own improvement. With flanking, high ground, charges, rivers, inspiration, fortify, perks and walls the result of an attack has many inputs; so far the player had to hover every target one by one (and on touch tap it) to learn whether it was worth it. Now the whole picture is on the map at once.
- `OUTLOOK` in `rules.js` (`margin` 2, `riskHp` 2, kinds with names and colours). In `game.js`: `attackOutlook(state, attacker, defender)` → 'kill' / 'win' / 'even' / 'lose' / 'die' from `previewAttack` (kill, attacker falls, otherwise HP dealt vs. taken – no counter or 2+ more dealt is favourable, 2+ more taken or the attacker left at ≤ 2 HP is costly); `attackOutlooks(state, unit, visible)` – every current attack target, best first, only visible ones; `outlookText(list)` ("2 sure kills, 1 costly").
- UI: a coloured badge at the top-right of each attackable enemy while an own unit is selected (drawn in canvas: crosshair, ^, =, v, !), "⚔ In reach: …" line in the unit panel, the outlook word at the end of the attack tooltip and the touch confirmation, help text.
- No AI change (it already scores attacks from the same preview). No state structure change (`state.version` stays 38).
- Tests: +1 logic (each kind on a built scenario, matches the preview definition, archer without counter, sorting, fog filter, attacked unit has none, summary text with plurals, purity, agreement with previews through a whole AI-vs-AI game). Smoke test: a sure kill and a second target next to the selected hero – the unit panel counts them (`artifacts/screenshot-outlook.png`). Also synced the stale version in `package-lock.json`.
- Status: `npm run check` green (155 logic tests + smoke).

## 2026-11-28 – Champion guard (v0.55.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.55.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (153 logic tests + smoke).
- Phase 25 (famous heroes), own improvement, second task. Bounties made famous heroes prized targets, but the player only learned what was at stake when the hero had already fallen, and the AI risked its own champions like any recruit. Now both sides protect them.
- `ADVISOR.championThreats` 2 and `championHp` 0.6 in `rules.js`, new kind `champion` (🎖, order 2.2 – after wounded, before winter). In `game.js`: `championAtRisk(unit, attackers)`; `adviseTurn` names the own hero with the highest bounty (then lowest HP) that can still move, hasn't attacked, isn't in an own city and stands where 2+ visible enemies – or one, when it is at ≤ 60 % HP – can strike next turn: "Ivo (Warrior) (5 kills, 6/10 HP) is within reach of 1 enemy – if it falls, the enemy collects a bounty of 5 gold; pull it back or cover it." A hero that already gets the "badly wounded" hint gets no second one. Fog-safe (visible enemies only, via `threatTiles`).
- AI: `dangerPenalty` is multiplied by `1 + bounty × DANGER.bounty` (0.05, so at most ×1.4) – a famous hero avoids pile-ons a bit more than a plain unit; one attacker is still a fair fight for melee.
- UI: red border for the hint like other urgent ones, help text (advisor list and the bounty paragraph).
- Balance (20 AI-vs-AI games, default settings, 300 half-turns max): wins 6 : 13, 1 stalemate both with and without the AI change, avg 53.3 vs 53.8 half-turns – a mild effect, as intended.
- No state structure change (`state.version` stays 38).
- Tests: +1 logic (no enemy / one attacker vs healthy hero no hint, worn-down hero exact hint, two attackers, order, not famous / no moves / attacked no hint, wounded hint wins, the more famous of two heroes named, nothing on the AI's turn, no side effects; AI danger penalty scales by the bounty exactly). Smoke test: a worn-down famous hero outside the city with an enemy two tiles away gets the advisor warning (`artifacts/screenshot-champion.png`).
- Status: `npm run check` green (154 logic tests + smoke).

## 2026-11-28 – Bounty (v0.54.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.54.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (151 logic tests + smoke).
- Phase 24 was done, so a new Phase 25 (famous heroes), own improvement. Heroes earn names and kills, but killing a famous enemy hero was worth no more than killing a recruit. Now a hero with a record is a prized target – and protecting your own champions matters.
- `BOUNTY` in `rules.js` (`minKills` 3, `perKill` 1, `max` 8). In `game.js`: `bountyFor(unit)` (0 for unnamed units and heroes under 3 kills, counted before the fatal blow); `attack` pays it to the killer's side both when the attacker destroys a hero and when a counterattack kills an attacking hero; the `attack` event carries `bounty` and `bountyTo`, `applyEvent` replays it; chronicle "… destroyed X (bounty N gold)" / "… fell in battle (bounty N gold)". `previewAttack` returns `bounty` (for a kill) and `bountyLost` (when the attacking hero would fall). `turnReport` adds `bountyLost` (names), `bountyGold`, `bountyWon`; `reportText` says "The enemy claimed N gold of bounty for Ivo." and "(bounty +N gold)" after fallen attackers. `unitSummary` has `bounty`. The advisor's sure-kill hint prefers a target with a bounty and names it ("… the enemy hero Bora the Archer (1 HP) – a bounty of 4 gold.").
- AI: `scoreAttack` adds 0.75 × bounty.
- UI: "💰 Bounty on its head: N gold" line in the unit panel (own or enemy), "bounty N gold" in the unit tooltip, "💰 bounty +N gold" / "your hero falls: the enemy gets …" in the attack preview, "💰 bounty +N" floater, help text.
- Balance (AI vs AI, default settings, 300 half-turns max, seeds 1–20 / 21–40): without bounty 6 : 14, 0 stalemates (avg 49 half-turns) / 12 : 7, 1 (69); final rules 6 : 13, 1 (54) / 9 : 9, 2 (78). A first version (every hero, 4 + 1 per kill, max 12) paid ~30 bounties a game and doubled game length with more stalemates – heroes are common, the extra gold kept both armies alive; paying it from the loser's treasury didn't help either. Limiting it to famous heroes keeps it rare (~3–4 a game).
- No state structure change (`state.version` stays 38; new event and report fields are optional).
- Tests: +2 logic (amounts, threshold and cap; attack kill pays the attacker, not taken from the loser, event, chronicle, exact replay, turn report for both sides, plain kill pays nothing; counterattack kill of a hero pays the defender, report text; advisor prefers and names the hero; AI picks a hero over an equal plain target; bounties in three AI-vs-AI games only for named heroes, to the other side, with the right amount). Smoke test: the unit panel shows the bounty line (`artifacts/screenshot-bounty.png`).
- Status: `npm run check` green (153 logic tests + smoke).

## 2026-11-27 – Sack (v0.53.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.53.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (149 logic tests + smoke).
- Phase 24 (the treasury), own improvement. Gold in the treasury was perfectly safe – a player could hoard behind a thin garrison with no risk, and taking a city only hurt the loser's income. Now a captured city is sacked, so a big treasury is a reason to spend or guard.
- `SACK` in `rules.js` (`share` 0.25, `capitalShare` 0.5, `max` 20). In `game.js`: `sackGold(state, victim, city)` (rounded down, never from debt, 0 for neutral cities) and `sackRisk(state, player)` → `{ city, capital }` (null when the player has no such city). `moveUnit` moves the gold from the loser to the captor on capture of a player's city (counted before the Horde loot); the `capture` event carries `sack` and `from`, `applyEvent` replays the transfer exactly; chronicle "captured X (sacked N gold from the AI treasury)" (with the Horde loot: "(loot 5 gold, sacked N gold …)"). `turnReport` counts `sacked` for the victim, `reportText` adds "The enemy carried off N gold from your treasury."
- UI: "Captured! 💰 sacked N" floater, a "🏴 A city lost to the enemy is sacked – it carries off gold: a city −N, your capital −M." line in the treasury panel, help text. No AI change – the AI sacks automatically when it captures; it spends its gold anyway.
- Balance (20 AI-vs-AI games, default settings, 300 half-turns max): wins 6 : 14, 0 stalemates (without sack 6 : 13, 1); 38 sacks moved 266 gold in total (~7 per sack).
- Test adjusted (not weakened): the enemy turn report test's exact text for a lost city now ends with the sacked gold, and it checks the exact amount.
- No state structure change (`state.version` stays 38; the new event fields are optional).
- Tests: +2 logic (share, capital share, cap, rounding, debt and neutral give nothing; neutral capture has no sack; enemy town and capital transfers, chronicle, exact replay, game goes on; turn report for loser vs captor and old reports; `sackRisk` incl. no capital; Horde loot + sack; sacks in three real AI-vs-AI games are within bounds and replay). Smoke test: the treasury panel shows the sack line with the exact amounts for 40 gold.
- Status: `npm run check` green (151 logic tests + smoke).

## 2026-11-27 – Treasury ledger (v0.52.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.52.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (146 logic tests + smoke).
- Phase 23 was done, so a new Phase 24 (the treasury), own improvement. The economy now has a dozen sources (growth, trade, unrest, focus, farms via growth, harvest, mines, pillage…), but the header only showed one number "+N". Now the player can see where the gold comes from and what is being lost.
- `LEDGER` in `rules.js` (source and loss icons/names, in panel order). In `game.js`: `cityIncome` is now the sum of the new `cityIncomeParts(city, state, calm)` – one source of truth, so the ledger can never disagree with the real income (zero parts left out, a `floor` part keeps the old "never below 0"); `cityLostIncome` (unrest = what the city would pay when calm with the turns to calm, pillaged mines with turns until the first works again, a cut trade route); `incomeLedger(state, player)` → `{ total (= incomeOf), sources, cities, lost }` (focus split by focus kind, the AI's difficulty bonus as its own source, capital first then richest); `lostText`.
- UI: a "💰 Treasury" panel under the advisor (closed by default, the summary shows "+N a turn · M lost"), the header gold is a button that opens it, key I (in the `?` overlay). Sources with totals, then each city row (parts as icons, lost gold in red; a click selects the city), a "Losing N gold a turn: unrest, …" line and the expected gold at the start of the next turn. Help text updated.
- Cleanup: the burning-farms AI test set `movesLeft = UNIT_TYPES.warrior.moves` (undefined) – now `.move`, as noted last run; the test still passes.
- No state structure change (`state.version` stays 38). No AI change.
- Tests: +3 logic (sources and city parts sum to `incomeOf`/`cityIncome`, no side effects, order, faction summed, two focus lines with negative gold, harvest, cut route / pillaged mine / unrest as lost income with turns, no cities, Hard bonus and Easy floor; sums match for both sides every turn of three AI-vs-AI games on Easy/Normal/Hard; key I). Smoke test: a click on the header gold opens the ledger, the total matches the header, a restless city shows its lost gold, a city row selects the city, no horizontal scroll at 390 px, I closes it (`artifacts/screenshot-treasury.png`, `screenshot-treasury-mobile.png`).
- Status: `npm run check` green (149 logic tests + smoke).

## 2026-11-26 – Raid alert (v0.51.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.51.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (145 logic tests + smoke).
- Phase 23 (raids on the land), own improvement. The AI now burns farms and pillages resources, but the player only learned about it in the next turn report – after the damage. The advisor now warns while there is still time to react.
- `raidThreat(state, player, enemies)` in `game.js` (pure, fog-safe – only the visible enemies passed in): the nearest visible raider (not a scout) standing on (first) or next to an own farm or unpillaged resource outside a city in own territory. `adviseTurn` adds a `raid` hint (🔥, order 5.1 – after repair, before unrest): "An enemy Warrior stands on / is next to your farm by <city> (your gold mine near <city>) and can burn (pillage) it next turn", plus "– strike it with <unit>." for an own unit that can attack it without dying (a kill first, then most damage), else "– move <unit> onto it to guard it." for the nearest unit that can reach the free tile. A click selects that unit (or shows the tile).
- UI: red border for the raid hint like other urgent ones, help text lists it. No state structure change (`state.version` stays 38).
- Noticed (not changed): the burning-farms AI test sets `movesLeft = UNIT_TYPES.warrior.moves`, but the field is `move`, so it sets `undefined`; the test still passes because the raider needs no movement. Worth a cleanup some day.
- Tests: +1 logic (no raider no hint, raider on the farm without a defender, archer striker named and selected, no defender once it has shot, raider next to the farm with a warrior to strike or guard, scout ignored, only visible enemies count, two tiles away no alarm, resource vs pillaged resource, foreign land, order, no side effects, not on the other side's turn).
- Status: `npm run check` green (146 logic tests + smoke).

## 2026-11-26 – Burning farms (v0.50.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.50.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (143 logic tests + smoke).
- Phase 22 was done, so a new Phase 23 (raids on the land), own improvement taken from Ideas. Farms were a safe one-time investment – an enemy standing on one only trampled the crop while it stayed. Now a raid can destroy one, so farms on an exposed side of a city are a risk worth guarding.
- `PILLAGE.farmGold` 3 in `rules.js`. In `game.js`: `canPillage` also accepts a farm in another player's territory (same rules: not a scout, hasn't attacked, a move left, not in a city); new `pillageKind` ('farm' / 'resource' / null); `pillage` hands farms to `burnFarm` – `tile.farm` is removed (no recovery timer – the owner has to lay it out again for 5 gold), +3 gold, the unit's turn ends, a `pillage` event with `farm: true` (replayed by `applyEvent`), chronicle line "… burnt a farm by <city>". `turnReport` counts `burnt` separately: "A farm of yours was burnt." (red bar, ✕ on the tile).
- AI: `pillageGoals` also lists enemy farms (w 0.9, below a resource's 0.95) – only farms it **sees** right now, since a farm may have been laid out since the AI last saw the tile (resources are part of the map, so `knows` is enough for them). The existing pillage call burns a farm it stands on.
- UI: "🔥 Burn farm (+3 gold)" in the unit panel instead of Pillage on a farm, "🔥 farm burnt +3" floater, `?` overlay text for P, help text.
- Balance (20 AI-vs-AI games, default settings with fog, 300 half-turns max): wins 6 : 13, 1 stalemate; 19 farms laid out, 2 burnt – a rare raid, within the noise of earlier samples.
- No state structure change (`state.version` stays 38).
- Tests: +2 logic (gold, farm gone, no timer, turn ends, chronicle, exact replay, event tiles, sounds, turn report texts incl. plural and red bar, raider is no victim, growth back to 1, owner can farm again, valid state; scout / attacked / no moves / not own turn / own farm / game over can't; AI goal for a visible farm with weight, none for a farm in the fog; a real AI turn burns a farm its unit stands on).
- Status: `npm run check` green (145 logic tests + smoke).

## 2026-11-25 – Farms (v0.49.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.49.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (141 logic tests + smoke).
- Phase 22 (working the land), own improvement. City growth could only be steered by the focus, which costs gold every turn. Farms are a one-time investment in the land around a city: a small city can be grown into a rich one without giving up the Balanced or Fortress focus.
- `FARMS` in `rules.js` (gold 5, perCity 2, AI reserve 18). In `game.js`: `cityFarms`, `workingFarms` (an enemy unit on the tile tramples it), `growthRate` (focus rate + working farms, but 0 stays 0 – commerce still halts growth), `farmCities`, `canFarm`, `buildFarm` (`tile.farm`, turn ends, `farm` event replayed by `applyEvent` and placed by `eventTiles`, chronicle line "… laid out a farm by <city>"). `growCities` uses `growthRate`; `growthLeft(city, state)` counts farms when given the state; `growthText` adds "(🌾 N farms)". Planting is not allowed on a farm. `stateProblem` validates farms (only `true`, only on plains).
- AI (`ai.js`): `layFarm` – with gold ≥ 23, one unfortified non-garrison unit on a farm spot next to an own growing city (not fully grown, focus lets it grow) lays a farm, smallest city first; called before the units move and at the end of the turn (after planting); `farmGoals` – with that gold, a unit in its own land with no enemy near is drawn to a free farm spot next to it (not scouts). ≈ 4–5 farms per game.
- UI: "🌾 Build farm (5 gold)" in the unit panel (names the city, disabled without gold), key K (in the `?` overlay), "🌾 farm −5" floater, build sound, wheat and green field strips drawn on the tile, the tile panel says "farm (the city next to it grows faster)". Help text updated.
- Balance (AI vs AI, default settings, 300 half-turns max, 40 games): with farms 22 : 16, 2 stalemates; without 23 : 14, 3 stalemates – within noise.
- State structure: `state.version` 38 (`tile.farm`; nothing to migrate).
- Test adjusted (not weakened): the planting test's AI-vs-AI check relied on seed 10 being a long stalemate (the only one of its three seeds where the AI planted at all). With farms that game ends at turn 24, so seed 16 (a long war now) replaces it; the assertion is unchanged.
- Tests: +2 logic (gold, turn ends, replay, key K, faster growth with 1 and 2 farms, trampling, commerce and full size, a captured city keeps the farm's benefit, save/migration/validation; every "can't" case and the gold check; AI only with gold to spare, unfortified, not for grown or commerce cities, not with an enemy near; farm goals; AI-vs-AI farms always next to own cities, states valid). Smoke test: the panel button lays a farm, gold, chronicle, growth text, tile panel (`artifacts/screenshot-farm.png`); "Same map again" comparison ignores farms.
- Status: `npm run check` green (143 logic tests + smoke).

## 2026-11-25 – Planting (v0.48.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.48.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (139 logic tests + smoke).
- Phase 22 (working the land), own improvement. Woodcutting was one-way: every felled forest was gone for good. Now the woods can be replanted – a slow investment (3 gold now, cover and 6 gold of timber later) and a way to grow cover in front of your own cities.
- `PLANTING` in `rules.js` (gold 3, rounds 4, AI reserve 20). In `game.js`: `canPlant`, `plantForest` (`tile.sapling` = the round it grows, unit's turn ends, `plant` event replayed by `applyEvent` and placed by `eventTiles`, chronicle line), `saplingRoundsLeft`, `growSaplings` at the start of each round (next to the pillage recovery): the tile becomes forest; a felled tile loses `felled`, plains of the map get `tile.planted` (kept even if felled again, so "Same map again" can restore every tile); one "🌲 … saplings grew into a forest" chronicle line per owner, seen by the owner and whoever sees the tiles. `stateProblem` validates saplings (integer round, only on plains).
- AI (`ai.js`): `plantSaplings` at the end of its turn – with gold ≥ 23, one unfortified unit with a move left on own plains plants, preferring felled tiles, else plains next to a forest; never with a visible enemy within 3 tiles. ≈ 5–6 plantings per game.
- UI: "🌱 Plant forest (3 gold)" in the unit panel (disabled without gold), key N (in the `?` overlay), "🌱 saplings −3" floater, build sound, green sprouts drawn on the tile, the tile panel says "saplings (a forest in N rounds)" / "planted forest". Woodcutting texts no longer say "for good". Help text updated.
- Balance (20 AI-vs-AI games, default settings with fog, 300 half-turns max): wins 6 : 10, 4 stalemates – in line with earlier samples.
- State structure: `state.version` 37 (`tile.sapling`, `tile.planted`; nothing to migrate).
- Test adjusted (not weakened): the seasons test pinned `STATE_VERSION` at 36 – it now checks `>= 36`.
- Tests: +2 logic (gold, turn ends, replay, save/migration/validation, key N, grows exactly at the set round and gives cover, chronicle, a planted forest stays "planted" when felled, a felled map forest grows back clean; every "can't" case and the gold check; AI only with gold to spare, unfortified, no enemy near, not on bare plains away from woods; AI-vs-AI games plant in their own territory and forests grow, states stay valid). Smoke test: the panel button plants, gold and chronicle, the tile panel counts down (`artifacts/screenshot-plant.png`); "Same map again" comparison restores planted tiles.
- Status: `npm run check` green (141 logic tests + smoke).

## 2026-11-24 – Woodcutting (v0.47.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.47.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (137 logic tests + smoke).
- Phase 21 was done, so a new Phase 22 (working the land), own improvement. The map never changed under the players' feet except for roads; now a forest is a resource you can cash in – at the price of its cover. A poor treasury gets a way out, and clearing the woods next to your cities takes away the attackers' cover (and your own).
- `TIMBER` in `rules.js` (gold 6, AI below 12 gold, no enemy within 3 tiles). In `game.js`: `canFell`, `fellForest` – the tile becomes `plains` with `tile.felled`, the unit's turn ends, a `fell` event (replayed by `applyEvent`, placed by `eventTiles`), a chronicle line. Defense, movement cost and the charge rule all follow the new terrain on their own.
- AI (`ai.js`): `fellTimber` – short of gold, one unit standing on its own forest (not fortified, not a city garrison, no visible enemy within 3 tiles) fells it, once before the units move and once before recruiting; `timberGoals` – a poor unit in its own land with no enemy near is drawn to an own forest right next to it. ≈ 1–1.5 fells per game.
- UI: "🪓 Fell forest (+6 gold)" in the unit panel, key H (in the `?` overlay), "🪓 timber +6" floater, build sound, stumps drawn on felled tiles, the tile panel says "felled forest (stumps)". Help text updated.
- Balance (AI vs AI, default settings with fog, 300 half-turns max, 40 games): with felling 19 : 16, 5 stalemates; without 16 : 20, 4 stalemates – within noise.
- State structure: `state.version` 36 (`tile.felled`; nothing to migrate – a missing flag means the terrain came with the map).
- Test adjusted (not weakened): the seasons test pinned `STATE_VERSION` at 35 – it is now 36.
- Known limitation: like built roads, a forest felled in the fog shows as plains on the explored map before you see it happen.
- Tests: +2 logic (gold, plains, lost cover, turn ends, replay, save/migration, key H; every "can't" case; AI only when poor, not fortified, not with an enemy near; AI-vs-AI games fell some forests in their own territory). Smoke test: the panel button fells a forest, gold and chronicle, the tile panel mentions the stumps (`artifacts/screenshot-woodcut.png`); "Same map again" comparison restores felled forests.
- Status: `npm run check` green (139 logic tests + smoke).

## 2026-11-24 – Winter camp (v0.46.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.46.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (136 logic tests + smoke).
- Phase 21 (the turning year), own improvement. Winter only had one answer – walk home – so a siege or a forward line simply bled 1 HP a turn. Now a unit can dig in for the winter: holding a position costs its turn but not its health.
- `SEASONS.camp` in `rules.js`, winter text mentions it. In `game.js`: `winterCamp` (fortified outside home in winter), `campSaves` (fortifying now would spare frost). `frostLoss` is 0 in a camp; `frostBound` is unchanged, so a camp still doesn't heal. The advisor's frost hint skips fortified units and adds "or fortify it in a winter camp" when the unit can still dig in.
- AI: `makeCamp` in `ai.js` – after the strikes, AI units that would freeze and haven't moved or attacked fortify (≈ 44 camps per game in a 20-game sample).
- UI: the fortify button shows "⛺ winter camp" (and the tooltip explains) when it would spare frost, the unit panel shows "⛺ Winter camp: …" instead of the frost warning, the frost line and the tile panel mention fortifying. Help text updated.
- Balance (20 AI-vs-AI games, default settings with fog, 300 half-turns max): wins 7 : 12, 1 stalemate, ~81 half-turns – in line with earlier samples.
- No state structure change (`state.version` stays 35).
- Test adjusted (not weakened): the winter advisor test expected the text to end with "bring it home." – a unit that can still fortify now gets "… bring it home or fortify it in a winter camp."; the new test checks both endings.
- Tests: +1 logic (camp spares frost but no healing, chronicle counts only the freezing unit, a moved unit can't make camp, no camp outside winter, advisor text and silence for a camp, AI `makeCamp` only for its own unmoved units). Smoke test: the fortify button offers the winter camp, F digs in, the panel shows the camp line, the advisor hint disappears (`artifacts/screenshot-camp.png`).
- Status: `npm run check` green (137 logic tests + smoke).

## 2026-11-23 – Winter advisor (v0.45.0, same run)
- Phase 21, second task of this run (the version was bumped once for the run). Frost is easy to forget until the HP are already gone, and the season badge only says what the season does, not which of your units is at risk.
- In `game.js`: `outsideHome` (not in own territory nor an own city – `frostBound` now uses it), `winterNear` (`'now'` in winter, `'soon'` in the last round before it, else null). `adviseTurn` gets a `frost` hint (❄, order 2.5 – right after wounded units in danger): the most wounded own unit outside home with ≤ `SEASONS.adviseHp` (60 %) HP that can still move and hasn't attacked, not the one the `wounded` hint already names, and not a 1-HP unit (frost can't hurt it). Text "Winter comes next turn – … start bringing it home." / "… is out in the winter cold – it loses 1 HP a turn outside your land; bring it home."; a click selects the unit.
- No state structure change (`state.version` stays 35).
- Tests: +1 logic (no hint two rounds before winter, the most wounded unit first in the last autumn round, the winter text, units without moves skipped, healthy and 1-HP units left alone, own territory is home, no seasons = never). Smoke test: the unit out in the winter cold appears in the advisor.
- Status: `npm run check` green (136 logic tests + smoke).

## 2026-11-23 – Seasons (v0.45.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.45.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (133 logic tests + smoke).
- Phase 20 was done, so I opened phase 21 (the turning year, own improvement). Every round played the same from the first turn to the last, so there was no rhythm to a war – no reason to time a campaign or pull a battered army back. Now the year turns.
- `SEASONS` in `rules.js` (`length` 3 rounds, order spring → summer → autumn → winter, `frostMinHp` 1, `aiFrostHp` 0.6). In `game.js`: `seasonAt` (derived from `state.turn`, nothing stored but the option), `seasonKind`, `seasonInfo`, `seasonStarted`, `riverCrossCost`, `frostLoss`, `frostBound`, `harvestGold`. Effects: `stepCost` uses `riverCrossCost` (spring +1, winter 0; bridges unchanged), `riverDefense` is 0 in winter, `cityIncome` adds the autumn harvest (owned, size 2+, calm), `endTurn` skips healing and takes 1 HP from units outside own territory/own cities in winter (never below 1, a chronicle line), and logs "❄ Winter has come: …" (public) on the first round of each season.
- AI: `frostGoals` in `ai.js` – in winter a unit outside its territory with ≤ 60 % HP gets only the nearest own cities as goals (`goalsFor`). Everything else (river costs) the AI gets for free through `stepCost`.
- UI: season badge in the header (tooltip with the effect and turns to the next season), the start-of-turn bar announces a new season (neutral colour), snow veil and flakes on the map in winter, frozen/swollen rivers, reddish forests in autumn, "❄ Winter outside your territory: no healing, −1 HP …" in the unit panel, frost and frozen-river notes in the tile panel, "🍂 Autumn harvest" in the city panel, "Seasons" checkbox in the new game dialog (remembered), "· no seasons" in the game info. Header stats now wrap on narrow screens. Help text updated.
- Balance (20 AI-vs-AI games, Medium, Normal with fog, 300 half-turns max): wins 7 : 10, 3 stalemates, ~86 half-turns (without seasons 6 : 10, 4, ~101) – no side favoured.
- State structure: `state.version` 35 (`seasons` option); migrated games continue without seasons (rules they started with); `stateProblem` validates it; `restartOptions` keeps it.
- Tests adjusted (not weakened): the river test and the city growth test check exact base costs/incomes, so they now start with `seasons: false` (seasons have their own tests); the perks test pinned `STATE_VERSION` to 34 – it now checks `>= 34`, the new test pins 35.
- Tests: +2 logic (season cycle and info, river cost/defense per season and bridges, harvest only for calm owned size-2+ cities in autumn and `incomeOf` agrees, no seasons = no change, restart options, validation, migration; frost outside territory and in enemy land, own territory and cities heal, never below 1, chronicle line, summer heals, season news once per season and public, AI frost goals, real AI-vs-AI games through two winters stay valid). Smoke test: spring badge at start, the end of round 9 brings the winter badge and banner, a unit outside our land shows the frost line (`artifacts/screenshot-winter.png`, `screenshot-winter-mobile.png`), no horizontal scroll on mobile.
- Status: `npm run check` green (135 logic tests + smoke).

## 2026-11-23 – Perks (v0.44.0, same run)
- Phase 20 (renamed "hindsight and veterans"), third task of this run. A promotion only added +15 % to both values, so every Veteran of a type was the same. Now each promotion is a small decision that shapes the unit.
- `PERKS` in `rules.js` (`kinds` drill / pathfinder / medic / lookout, `aiOrder` per unit type). In `game.js`: `perksOf`, `hasPerk`, `perkChoices` (rank − perks learned, so no pending field is needed), `perkOptions`, `perkProblem`, `learnPerk` (own unit, own turn, free, doesn't use the turn; a `perk` event – replayable, never animated – and a chronicle line), `medicBonus`, `perkText`, `perkAttackMult`, `perkSight`. Effects: `attackPower` and `unitSummary` (Drill), `stepCost` (Pathfinder, also against the faction forest cost – the lower one wins), `visibleTiles` (Lookout), `endTurn` healing (Medic: +1 for the medic and own neighbours when they heal at all; medics don't add up). A retrained unit keeps its perks.
- AI: `pickPerk` / `learnPerks` in `ai.js`, at the start of its turn (units promoted while defending) and at its end.
- Advisor: new `perk` hint (★) for a promoted unit with a choice left; a click selects it.
- UI: "★ Choose a perk" buttons in the unit panel, a "Perks: ⚔ Drill, …" line, perk names in the unit tooltip, attack in the panel includes Drill. Help text updated.
- Balance (20 AI-vs-AI games, Normal with fog, 300 half-turns max): wins 11 : 7, 2 stalemates, ~90 half-turns (before: 10 : 8, 2, ~79). The AI mostly picks Drill (Medic and Lookout as second perks).
- State structure: `state.version` 34 (optional `unit.perks`), trivial migration – old Veterans simply get their choice; `stateProblem` validates perks (known, unique, at most one per rank above Recruit).
- Test adjusted (not weakened): the chronicle places test pinned `STATE_VERSION` to 33 – it now checks `>= 33`, the new test pins 34.
- Tests: +3 logic (choice per rank, every reason, Drill attack, free, event + replay + not animated, chronicle, advisor hint, second different perk, Lookout sight ring, validation, migration; Pathfinder step cost, Medic healing incl. no stacking and only own units; AI pick order, real AI games leave no open choice and stay valid, `learnPerks` leaves the player's units alone). Smoke test: a Veteran in the capital shows 4 perk buttons and the advisor hint, Drill is learned by a click without using moves (`artifacts/screenshot-perks.png`).
- Status: `npm run check` green (133 logic tests + smoke).

## 2026-11-23 – Chronicle places (v0.44.0, same run)
- Phase 20, second task of this run (the version was bumped once for the run). The chronicle said "Enemy: Horseman destroyed Warrior", but not where – on a bigger map, or after the unit had moved on, the player had to guess.
- In `game.js`: `addLog` stores the tile of an entry (`q`, `r`) – `where.place`, else the last of `where.at` (the defender of a fight, the city of a recruit or capture, the unit of a promotion); ruins pass their tile as `place`. `logFor` hands the place out only with entries the viewer saw; the merged "Enemy actions in the fog of war" lines never carry one, so nothing leaks.
- UI: a chronicle line with a place shows ⌖ and a pointer; a click scrolls the (zoomed) map to the tile and pulses a yellow ring on it for 1.6 s (`view.ping` in `render.js`). Chronicle text is now escaped (unit names may come from an imported file). Help text updated.
- State structure: `state.version` 33 (optional `q`/`r` on log entries), trivial migration; `stateProblem` now validates the chronicle (array, integer turn, text, known tile for a place).
- Test adjusted (not weakened): the pursuit test pinned `STATE_VERSION` to 32 – it now checks `>= 32`, the new test pins 33.
- Tests: +1 logic (a fight placed on the defender, `logFor` passes the place, fog lines have none while the author sees where, entries without a place, validation, migration). Smoke test: after the enemy kill the "destroyed" line has a place, a click sets the ring on that tile, no fog line carries one (`artifacts/screenshot-ping.png`).
- Status: `npm run check` green (130 logic tests + smoke).

## 2026-11-23 – Replay enemy turn (v0.44.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.44.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (127 logic tests + smoke).
- Phase 19 was done, so I opened phase 20 (own improvement). The AI turn plays once; a player who looked away (or plays with animations off) only had the report line and the ✕ marks to guess what happened. Now the enemy's turn can be watched again.
- In `game.js`: `eventTiles` (where an event happens – tiles, `[]` for a secret focus, `null` for bookkeeping without a place), `eventSeen`, `enemyTurnReplay(before, events, viewer)` → `{ before, events, seen }` with a private copy of the state, or null when the viewer saw nothing. Visibility is judged on a replayed copy at the moment of each event, exactly as the animation does – `anim.js` now uses `eventTiles` instead of its own list, so the two can't disagree. No state structure change: the replay lives in memory until the player ends the turn (not saved, so a reload drops it).
- UI: the start-of-turn bar gets a "↺ Replay enemy turn" button (if nothing else is reported it says "The enemy was active in sight (n actions)"), key V (also in the `?` overlay). The replay plays on a copy of the state from before the enemy turn – at normal speed when animations are off – and the map then returns to now; the button turns into "⏹ Skip replay" meanwhile, Esc or a click skips too. Help text updated.
- Tests: +2 logic (an attack on an own unit is seen, the copy is private, a march in the fog isn't, a walk ending in sight is, bookkeeping and focus never count, spawns are judged after they appear, no fog = all seen, key V; real AI turns on 3 seeds: the replayed copy ends in the same units and cities, `seen` within the event count). Smoke test: the banner shows the button, a click starts the replay ("Skip" label, busy), the map returns with the state untouched, V starts it again and Esc skips (`artifacts/screenshot-replay.png`).
- Status: `npm run check` green (129 logic tests + smoke).

## 2026-11-23 – Pursuit (v0.43.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.43.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (124 logic tests + smoke).
- Phase 19 (manoeuvre, own improvement), third task. After hit and run gave riders a role, foot soldiers that won a fight were still stuck on their tile, so a broken enemy line closed again for free. Now a warrior or spearman that destroys an adjacent defender can step into the gap.
- `PURSUIT` in `rules.js` (`types` warrior + spearman, `aiHpShare` 0.6). In `game.js`: `isPursuer`, `pursuesInto` (for the preview), `pursuitTile`. `attack` sets `unit.pursuit = {q, r}` on a kill at distance 1 when the freed tile is passable and not a city (a killed garrison still has to be followed up next turn – the same rule as for hit and run). `searchMoves` gives a unit with no moves left exactly that tile at cost 0 while it is free and it is the owner's turn, so `reachable`, `pathTo`, `moveUnit`, the reach highlight and clicking work unchanged. Any move and `endTurn` clear it; the `attack` event carries `pursuit` and `applyEvent` restores it (a `move` clears it). It is optional: the unit doesn't count as "ready" for Tab or the end-turn reminder.
- AI: `pursue` in `ai.js`, after the strikes (next to `withdraw`) – advances when the freed tile is no more exposed than staying, or when a unit with ≥ 60 % HP gets next to a known enemy city it wasn't next to; a garrison never leaves its own city.
- UI: "➜ Pursuit: click the freed tile to advance there for free – or stay where you are" in the unit panel, "can pursue" tag in the tooltip, the attack preview adds "· then it can advance", warrior/spearman descriptions mention it. Help text updated.
- Balance (20 AI-vs-AI games, Normal with fog, 300 half-turns max, my script): wins 10 : 8, 2 stalemates, ~79 half-turns (without pursuit 8 : 9, 3, ~91); 580 pursuit rights, 167 advances. Games end a bit sooner, no side favoured.
- State structure: `state.version` 32 (optional `unit.pursuit`), trivial migration; `stateProblem` validates it (integers, next to the unit).
- Test adjusted (not weakened): the hit and run test pinned `STATE_VERSION` to 31 – it now checks `>= 31`, the new test pins 32.
- Tests: +3 logic (the right after a kill, reach of exactly that tile at cost 0, not "ready", event + replay, the free step and the move replay; no pursuit for archers, horsemen or into a city, a tile taken by a friend, expiry at turn end, only on the owner's turn, validation, migration; AI advances when safe, stays when exposed, presses an enemy city when healthy but not when wounded, 3 real AI-vs-AI games with pursuits and advances). Smoke test: a warrior in the capital kills a weak scout by a click, the panel offers the pursuit and a second click advances into the freed tile.
- Status: `npm run check` green (127 logic tests + smoke).

## 2026-11-23 – Hit and run (v0.42.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.42.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (121 logic tests + smoke).
- Phase 19 (manoeuvre, own improvement), second task. Horsemen were just faster warriors: after a strike they stood next to the enemy, exposed to a pile-on. Now fast units can raid – strike and pull back – which gives cavalry and scouts a role of their own; spearmen, zones of control and terrain still check them.
- `SKIRMISH` in `rules.js` (`types` horseman + scout, `moveCost` 1). In `game.js`: `isSkirmisher`, `movesAfterAttack`, `canWithdraw`. `attack` leaves a surviving skirmisher `movesLeft − 1` (a charge after 2 steps leaves 1 to pull back) and sets `unit.raided` when moves remain; `cityForbidden` keeps a raided unit out of foreign cities (no killing a garrison and riding in the same turn); `attackTargets` stays empty (`hasAttacked`). `endTurn` clears `raided`. The `attack` event carries `movesLeft`, so replay restores the kept moves and the flag. `unitSummary.hitAndRun`.
- AI: `withdraw` in `ai.js`, run after the lined-up strikes for every raided unit – moves to the reachable tile with the lowest exposure (enemies that can reach it × wounds − terrain defense; an own city is safe), only when clearly safer (margin 0.25). In 3 AI-vs-AI test games: 51 raids, 39 pull-backs.
- UI: "🏇 Hit and run: 3 move left to pull back – no second attack, no foreign city" in the unit panel, "hit and run" tag in the tooltip, the attack preview adds "· then 3 move to pull back", horseman/scout descriptions mention it. Help text updated.
- Balance (20 AI-vs-AI games, Normal, 300 half-turns max): wins 8 : 11, 1 stalemate, ~74 half-turns (without hit and run 8 : 10, 2, ~75).
- State structure: `state.version` 31 (optional `unit.raided`), trivial migration; `stateProblem` validates it.
- Test adjusted (not weakened): the forced march test pinned `STATE_VERSION` to 30 – it now checks `>= 30`, the new test pins 31.
- Tests: +3 logic (kept moves, no second attack, event + replay, pulling back out of a zone of control, warriors unchanged, flag cleared at turn end; a killed garrison's city is off limits until next turn, one move left = nothing kept, dying attacker, validation, migration; AI `withdraw` to a safer tile, no move without a raid or without danger, 3 real AI-vs-AI games with raids and pull-backs). Smoke test: a horseman in the capital clicks an adjacent enemy, keeps 3 moves and shows the panel line (`artifacts/screenshot-raid.png`).
- Status: `npm run check` green (124 logic tests + smoke).

## 2026-11-22 – Forced march (v0.41.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.41.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (119 logic tests + smoke).
- Phase 18 was done, so I opened phase 19 (manoeuvre, own improvement). Movement was fixed per type, so a defender one tile short of a threatened city simply arrived too late. Now a unit can push on at a price – a real trade-off between tempo, HP and striking power.
- `FORCED_MARCH` in `rules.js` (`bonus` 1, `hpCost` 2, `aiHpShare` 0.6). In `game.js`: `forcedMarchProblem` (reason or null: game over, not your turn, already marched, already acted – moved, attacked or spent moves –, too weak), `canForceMarch`, `forceMarch` (+1 move, −2 HP, `unit.marched` and `moved` – so no healing at the end of the turn –, leaves fortify/watch/move order/exploring; replayable `march` event), `marchReach` (reach with a march, nothing changed). `attackTargets` is empty for a marched unit. `endTurn` clears `marched` for the player ending the turn (after healing), so it lives for one turn only. `unitSummary.forcedMarch`.
- AI: `assignGarrisons` – when no unit reaches a threatened unguarded city, it picks a non-siege unit with ≥ 60 % HP that reaches it with a march (`result.marches`); `holdCity` marches first. In 12 AI-vs-AI games (Normal, 300 half-turns max) the situation never came up (0 marches; wins 5 : 7), so it is a rare emergency move – balance is unchanged.
- Advisor: the unguarded-city hint adds "A forced march (🥾) gets your Warrior there in time (−2 HP)." (and `marchUnitId`) when no unit reaches the city normally but one would with a march.
- UI: "🥾 Forced march +1 move · −2 HP · no attack" button in the unit panel (its tooltip counts the extra tiles in reach), key M (also in the `?` overlay), a "🥾 Forced march: …" line on a marched unit, a small boot drawn on it, "forced march" tag in the unit tooltip, a floater when it's seen, step sound. Help text updated.
- State structure: `state.version` 30 (optional `unit.marched`), trivial migration; `stateProblem` validates it.
- Test adjusted (not weakened): the recruit orders test pinned `STATE_VERSION` to 29 – it now checks `>= 29`, and the new test pins 30.
- Tests: +2 logic (every reason, HP and moves, larger reach equals the marched reach, no attack, fortify/watch/order cleared, event + replay + sound, walking to a tile only the march reaches, no healing, flag cleared at turn end, march again next turn, never below 1 HP, validation, migration, key M; AI garrison by march in a real AI turn, no march when wounded or without threat; advisor tip and its absence when a unit reaches the city normally). Smoke test: an archer in the capital marches from the panel – HP 6, move 3, panel line, button gone (`artifacts/screenshot-march.png`).
- Status: `npm run check` green (121 logic tests + smoke).

## 2026-11-22 – Recruit orders (v0.40.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.40.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (117 logic tests + smoke).
- Phase 18 (city management, own improvement), third task. When a city couldn't recruit (a few gold short, or a unit standing in it), the player had to remember to come back next turn – and on a busy front a turn often started without the planned recruit. Now the city can take an order.
- In `game.js`: `recruitOrderProblem`, `setRecruitOrder`, `clearRecruitOrder`, `recruitOrderBlocker` ('gold' / 'occupied' / null), `recruitOrderText`, `fillRecruitOrders`. `city.order` holds a unit type. `endTurn` calls `fillRecruitOrders` at the start of the owner's turn after income and random events (so a harvest can pay for it), cities in id order while gold lasts; the purchase goes through `buyUnit` (price at that moment, academy XP, rally point), so the recruit can't act until the next turn – the same as clicking recruit at the turn start. A replayable `order` event comes right before the `spawn`. Any recruit in the city fulfils the order; a captured city loses it (also in replay). The AI doesn't use orders (it recruits directly). Named `recruitOrder…` because `setOrder`/`cancelOrder` already mean move orders.
- UI: in the city panel a recruit button that can't be bought now becomes a dashed "⏳ order" button (it keeps the unit description in its tooltip); the ordered one is highlighted and pressing it again cancels; a "⏳ Ordered: … – waits for gold (x/y)" / "waits until the city tile is free" line with "✖ Cancel order"; number keys order when they can't recruit; a small hourglass left of the size dots on the map; the city tooltip shows the order; the start-of-turn banner says "Archer recruited in … as ordered (−12 gold)". Help text and the shortcut overlay updated.
- State structure: `state.version` 29 (optional `city.order`), trivial migration; `stateProblem` validates it (known type, owned city).
- Tests adjusted (not weakened): the city focus test pinned `STATE_VERSION` to 28 – it now checks `>= 28`, and the new test pins 29. The smoke test read the title of the scout's `data-buy` button in an occupied city, which is now an order button (`data-order`); it reads that one and still checks the scout description.
- Tests: +2 logic (who may order, waiting for gold and for room with texts, bought at the turn start with the right gold, can't act, event order + replay, harvest pays for it, recruiting fulfils it, clearing, several cities with limited gold in id order, capture incl. replay, game over, validation, migration; a 40-turn game against the AI where the player only orders keeps a valid state and buys several units). Smoke test: ordering an archer in the occupied capital, key 1 switches the order, pressing it again cancels, then a real turn end buys the archer and the banner says so (`artifacts/screenshot-order.png`).
- Status: `npm run check` green (119 logic tests + smoke).

## 2026-11-21 – Levy (v0.39.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.38.0–v0.39.0) is ahead of `main` (v0.37.0) – please merge it.
- Starting state green (115 logic tests + smoke).
- Phase 18 (city management, own improvement), second task. A city's size was only ever income; when the treasury was empty an attacked city had no answer. Now population can be turned into soldiers in an emergency – at a lasting price, since the lost size costs gold every turn and takes 5–7 turns to regrow.
- `LEVY` in `rules.js` (`type` warrior, `minSize` 2, `sizeCost` 1, `aiThreat` 3). In `game.js`: `levyProblem` (reason text or null: game over, not own city / not own turn, unrest, too small, occupied), `canLevy`, `levy` – the city loses a size, growth progress resets, a `levy` event (replayable through the same branch as `grow`) is followed by a normal `spawn`; the warrior is free, raw (no academy XP), can't act this turn and gets the city's rally point order. Chronicle entry.
- AI: `shouldLevy` in `ai.js` – in `recruit` (both calls), when nothing is affordable, the city is empty and grown, and a visible enemy is within 3 tiles. About one levy per AI-vs-AI game (12 games: 12 levies; wins 5 : 5, 2 stalemates – the same split as without it).
- Advisor: the unguarded-city hint adds "No gold to recruit – levy a Warrior there (costs a size)." (and `levy: true`) when the player can't afford any unit and the city can levy.
- UI: "⚑ Levy Warrior · free · −1 size" button under the recruit buttons, shown only in cities of size 2+ (disabled with a reason in the tooltip; a restless city also gets a hint line); key L; a floater "⚑ levy −1 size" when it is seen; help text updated. No state structure change (`state.version` stays 28).
- Test adjusted (not weakened): "repair: the AI walks back …" asserts that at least one repair happens in real AI-vs-AI games on six seeds; repairs are rare (~0.5 per game) and the levies changed those games so none happened. The same assertion now runs on eight seeds (+12, +14).
- Tests: +2 logic (every reason, free, size and growth, income drop, raw warrior that can't act, event order, sound, replay, rally point, no academy XP, game over, key L; AI only in an emergency – no enemy / gold / too small – and a real AI turn levying a defender; advisor text with and without gold). Smoke test: a size-2 capital shows the button, clicking it gives a free warrior and size 1, the button disappears (`artifacts/screenshot-levy.png`).
- Status: `npm run check` green (117 logic tests + smoke).

## 2026-11-21 – City focus (v0.38.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". Thanks for merging v0.37.0 into `main`; `dev` now holds only v0.38.0 on top of it.
- Starting state green (113 logic tests + smoke). `dev` was fast-forwarded to the merge commit on `main` first (no force).
- Phase 17 was done, so I opened phase 18 (city management, own improvement). Cities had no decision of their own besides buildings: every city simply grew and paid. Now the player chooses what each city works towards, which makes growth, sieges and frontier cities a trade-off.
- `FOCUS` in `rules.js` (`kinds` balanced / commerce / granary / fortress with `gold`, `growth`, `defBonus`; `aiThreat` 3). In `game.js`: `focusOf`, `cityFocus`, `setFocus` (own city, own turn, free, emits a replayable `focus` event), `focusText`. `cityIncome` adds the focus gold (never below 0; a restless city still pays 0), `growCities` adds the focus growth rate (0 = halted), `growthLeft`/`growthText` follow it ("growth halted: commerce focus"), `cityDefenseMult` multiplies by the fortress bonus (siege engines ignore it like walls, via `defenseValue`). Income and growth are worked out at the owner's turn start, so the focus left at the end of a turn is the one that counts – switching mid-turn gains nothing. A captured city loses its focus (also in replay).
- AI: `pickFocus` / `setFocuses` in `ai.js`, run at the end of the AI turn – fortress with a visible enemy within 3 tiles, balanced while restless or besieged, granary while it can grow, commerce once fully grown.
- Advisor: new low-priority `focus` hint (after build) – a fully grown city not on Commerce, or a Fortress with no visible enemy within 3 tiles.
- UI: "Focus" section with four buttons in the city panel (current one outlined), focus line in the panel and city tooltip, key C cycles it, a small badge right of the size dots on own cities (coin / ear of grain / tower; the AI's focus stays hidden, though a fortress shows in its defense %). Focus events of the AI are not animated. Help text updated.
- Balance (20 AI-vs-AI games, Normal, both sides use focus, 300 half-turns max): wins 9 : 9, 2 stalemates, ~68 half-turns per game (without focus 8 : 11, 1, ~61). Focus share of owned city-turns: commerce 59 %, granary 21 %, fortress 19 %, balanced 2 %.
- State structure: `state.version` 28 (optional `city.focus`, never stored as 'balanced' or on neutral cities), trivial migration; `stateProblem` validates it.
- Tests: +2 logic (commerce income and halted growth, granary halves the wait, fortress defense vs. siege, income floor, who may set it, event + replay + sound, balanced removes the field, capture resets it incl. replay, validation, migration; AI picks per situation, `setFocuses` idempotent, a real 30-turn AI game keeps valid focuses and leaves the player's cities alone; advisor hints and when absent; C key). Smoke test: panel button sets Granary (growth line says 3 turns, no gold spent, `artifacts/screenshot-focus.png`), C cycles to Fortress, Balanced clears it.
- Status: `npm run check` green (115 logic tests + smoke).

## 2026-11-20 – Unrest (v0.37.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.26.0–v0.37.0) is ahead of `main` (v0.25.0) – please merge it.
- Starting state green (111 logic tests + smoke).
- Phase 17 (living cities, own improvement), third task. Taking an enemy city paid off from the very next turn, so a quick raid on a city was always worth it and garrisons only mattered against a counterattack. Now a conquered city has to be pacified, which rewards leaving a unit inside.
- `UNREST` in `rules.js` (`turns` 4, `garrisonCalm` 2). In `game.js`: `cityUnrest`, `unrestCalm`, `unrestTurnsLeft`, `unrestText`, `calmCities`. Capturing a city from another player sets `city.unrest = 4` (also when the old owner retakes it); a neutral city joins willingly. `cityIncome` is 0 and `growCities` skips the city while restless. At the start of the owner's turn (`endTurn`, before growth and income, so a calmed city pays the same turn) unrest drops by 1, by 2 with an own unit inside: 3 missed incomes without a garrison, 1 with one. The `capture` event carries `unrest`, a new `calm` event (replayable, `boon` sound) and a chronicle entry announce the end.
- AI: `assignGarrisons` keeps a unit that stands in a restless city there even without a threat nearby.
- Advisor: new `unrest` hint (✊, after repair) – an unguarded restless city a unit can walk into this turn, naming the nearest unit.
- UI: a small flame on the roof of a restless city, "✊ Unrest: no income, no growth · calms in N turns (…)" in the city panel and tooltip, growth line "growth halted: unrest", trade line "+1 gold once the unrest ends", the start-of-turn bar says when a city accepted your rule. Help text updated.
- Balance (20 AI-vs-AI games, Medium, 300 half-turns max): wins 6 : 12, 2 stalemates (without unrest 7 : 11, 2); 47 restless captures; about 1 % of owned non-capital city-turns are restless.
- State structure: `state.version` 27 (optional `city.unrest`), trivial migration; `stateProblem` validates it.
- Tests: +2 logic (neutral capture calm, enemy capture with replay, no income/growth, exact turns without and with garrison, pays on the calming turn, calm event/log/replay, enemy inside is no garrison, retaking restarts unrest, game over, texts, validation, migration; advisor hint and when it is absent, AI garrison kept in a real AI turn). Smoke test: a unit walks into an AI city, panel and tooltip show the unrest (`artifacts/screenshot-unrest.png`).
- Status: `npm run check` green (113 logic tests + smoke).

## 2026-11-20 – Trade routes (v0.36.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.26.0–v0.36.0) is ahead of `main` (v0.25.0) – please merge it.
- Starting state green (108 logic tests + smoke).
- Phase 17 (living cities, own improvement), second task. Roads only made movement cheaper; the road network between cities meant nothing economically, and a raid deep in enemy land could only hit resources. Now roads carry trade, so holding the cities along a road and keeping it clear pays off.
- `TRADE` in `rules.js` (`income` 1). In `game.js`: `tradeRoute(state, city)` → `null` (neutral) / `'hub'` (own capital, also a captured enemy capital) / `'linked'` / `'cut'` / `'none'` – a breadth-first search from the city along road tiles to an own capital; own cities are links, neutral and enemy cities break the chain, a tile with an enemy unit blocks it (`'cut'` = a road exists without the blockers). `cityIncome` adds +1 for a linked city (only with a state; computed, nothing stored). `tradeText`, `cutRoutes`, and for the AI `tradeTargets` / `cutsAt` / `routesCutBy`.
- AI: `blockadeGoals` in `ai.js` – a melee unit (not archers/catapults, not scouts) gets a goal (w 0.85, within 3 tiles) on a known enemy road tile where standing would cut a working route; a route already cut by another unit offers none, so one blockader per route. City goals nearby still win, so blockades happen on roads between cities.
- Advisor: new `trade` hint (🛤, after repair) when visible enemies alone cut a route – it points at the nearest one on the road. A blocker hidden in fog never shows in the advisor. Known limitation: the city panel/income still say "cut" when the blocker is hidden (the caravans don't arrive), which hints that someone is out there – accepted as a feature for now.
- UI: city panel line "🛤 Trade route to the capital: +1 gold" / "Trade route cut: an enemy blocks the road" (red) / "No trade route: no road to the capital" / "Trade hub …" for own cities, also in the city tooltip. Help text updated.
- Balance (20 AI-vs-AI games, Medium, 300 half-turns max): wins 7 : 11, 2 stalemates – the same two as without trade routes (6 : 12, 2). About 60 % of owned non-capital city-turns are linked, ~1 % cut. On the large map seed 5 the game in the "map sizes" test now runs 118 half-turns instead of 50, so that test takes ~5 s instead of ~2 s (the per-turn cost of the trade search is small – profiled).
- No state structure change (`state.version` stays 26).
- Tests: +3 logic (hub/linked/cut/none and texts, income change and its payout at turn start, own units don't block, a built road links again, own city as link vs neutral/enemy city, captured capital is a hub; advisor hint for a visible blocker but not a hidden one, then named once seen; AI blockade goals, archers excluded, one blockader per route, own routes ignored, a real AI turn steps onto the road and cuts it). Smoke test: the capital panel shows the trade hub line.
- Status: `npm run check` green (111 logic tests + smoke).

## 2026-11-19 – City growth (v0.35.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.26.0–v0.35.0) is ahead of `main` (v0.25.0) – please merge it.
- Starting state green (106 logic tests + smoke).
- Phase 16 was done, so I opened phase 17 (living cities, own improvement). A city gave the same income from the turn it was taken to the end of the game, so holding one longer meant nothing and a siege only mattered at the moment of capture. Now cities grow, sieges hurt and a long-held city is worth more.
- `GROWTH` in `rules.js` (`maxSize` 3, `turns` [5, 7], `income` 1, `captureLoss` 1, `aiGoalBonus` 0.1). In `game.js`: `citySize`, `growthLeft`, `citySieged` (any enemy unit on a neighbouring tile), `growthText`, `growCities` – called in `endTurn` for the player whose turn starts, before income, so a new size pays at once. `cityIncome` adds +1 per size above 1. A captured city drops one size (never below 1) and its progress resets; the `capture` event carries the new size, a new `grow` event (replayable, `boon` sound) and a chronicle entry announce growth. Neutral cities stay at size 1.
- AI: city goals weigh +0.1 per size above 1 (`goalsFor`). No other AI change needed – growth is automatic. Balance: in AI-vs-AI games on Medium cities reach size 2–3 during the game; the extra income is modest (+1/+2 per city).
- UI: dots along the bottom of a city tile (filled = reached size), "Size 2/3 · grows in 4 turns" / "growth halted: enemy at the gates" / "fully grown" in the city panel and tooltip. For cities that aren't yours only the size is shown, so the AI's progress in the fog stays hidden. The start-of-turn bar says "Your Capital grew to size 2 (+1 gold).". Help text updated.
- State structure: `state.version` 26 (`city.size`, `city.growth`), migration gives every city size 1; `stateProblem` validates both.
- Test adjusted (not weakened): `pillageSetup` sets all cities to full size, because the pillage test checks the AI's exact income over 12 turns and growth would otherwise raise it mid-test.
- Tests: +2 logic (sizes after exactly 5 owner's turns, event and chronicle, income, new size pays the same turn, max size, siege halts but own neighbours don't, capture shrinks and resets with replay, texts, validation, migration; two real AI-vs-AI games keep sizes in range with neutral cities at 1 and some city growing, AI goal weight). Smoke test: city tooltip has the size, the city panel shows "Size 1/3 · grows in 5 turns".
- Status: `npm run check` green (108 logic tests + smoke).

## 2026-11-19 – Recruit suggestion (v0.34.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.26.0–v0.34.0) is ahead of `main` (v0.25.0) – please merge it.
- Starting state green (105 logic tests + smoke).
- Phase 16 (guidance, own improvement), second task. The advisor said "recruit a unit" but not which one; with six types and counters (spearmen vs horsemen, catapults vs garrisons) a newer player had to know the rules by heart.
- `ADVISOR.recruit` in `rules.js` (`range` 6, `siegeRange` 5, `unknownShare` 0.4). `suggestRecruit(state, player, city)` in `game.js` (pure, fog-safe – only visible enemies and explored cities): returns `{ type, reason }` or null (not own, occupied, game over, no gold). In order: Spearman when visible enemy horsemen within 6 tiles are at least half of the enemies there; Catapult for a known enemy city within 5 tiles when the army has no siege unit and fewer than 2 enemies are near (reason names the walls if any); with enemies near an Archer when ≥ 2 melee units and fewer than half as many ranged, else a Warrior; with none near a Scout when ≥ 40 % of the map is unexplored and there is no scout, a Horseman for the nearest known neutral city; else a Warrior. Unaffordable picks are skipped; last resort is the cheapest affordable type.
- UI: the suggested recruit button gets a light outline and ★, a "★ Suggested: Spearman – counters the 1 enemy horseman nearby." line under the buttons. The advisor's recruit hint now names it ("recruit a Spearman in Your Capital (counters …)") and carries `unitType`. Help text updated. No state structure change (`state.version` stays 25).
- Tests adjusted (not weakened): the advisor test's exact recruit text now includes the type and reason; the smoke advisor check matched "recruit a unit in" and now matches "recruit a/an <Type> in <city> (<reason>)."
- Tests: +1 logic (every branch incl. thresholds, plurals, walls, affordability fallbacks, occupied/foreign city, game over, fog: hidden horseman ignored, scout only without a scout, advisor text and `unitType`, no side effects). Smoke test: after the advisor click exactly one suggested button and the suggestion matches the hint (`artifacts/screenshot-advisor.png`).
- Status: `npm run check` green (106 logic tests + smoke).

## 2026-11-18 – Advisor (v0.33.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.26.0–v0.33.0) is ahead of `main` (v0.25.0) – please merge it.
- Starting state green (103 logic tests + smoke).
- Phase 15 was done, so I opened phase 16 (guidance, own improvement). The game has grown many mechanics and the "How to play" text is a wall; a newer player easily misses an unguarded city or a free kill. Now an advisor points at what matters this turn.
- `ADVISOR` in `rules.js` (`limit` 3, `dangerRange` 3, `woundedShare` 0.4, `buildReserve` 10, `buildOrder`, kinds with icon and order). In `game.js`: `adviseTurn(state, player)` – one hint per kind, sorted by urgency: `undefended` (own city without garrison, nearest visible enemy ≤ 3 tiles), `finish` (preview says the target dies and the attacker survives; weakest target), `wounded` (≤ 40 % HP, can still move, on a tile `threatTiles` marks, not in an own city), `capture` (a known foreign city reachable this turn – enemy capital first; scouts excluded by the normal movement rules), `ruin` (a ruin the player believes in, reachable), `repair` (own pillaged resource, enough gold; names the unit if one stands on it), `recruit` (free own city and enough gold) or else `build` (first affordable building in `buildOrder` that still leaves 10 gold). Fog-safe: only visible enemies, explored cities/ruins. Pure, changes nothing; nothing on the AI's turn or after the game. Max ~8 ms on a large map.
- UI: a collapsible "💡 Advisor" panel under the army list (count in the summary, red/gold borders for urgent hints); a click selects the unit (scrolls the zoomed map like the army list – shared `bringIntoView`) or the city; the open/closed state is a viewer preference in localStorage. Help text updated. No state structure change (`state.version` stays 25).
- Test adjusted (not weakened): the smoke rally-point check computed the flag tile's screen position before clicking the panel button; with the advisor above the city panel the click now scrolls the page, so the test scrolls back and measures the tile again before clicking it.
- Tests: +2 logic (recruit / build with reserve and order / nothing left to build; undefended with garrison, range and fog; sure kill vs healthy enemy and already attacked; wounded thresholds and no enemy; capture by horseman not scout, out of reach; ruin; repair walk-there vs now and no gold; limit and order, AI turn, game over, no side effects, 3 real AI-vs-AI games with well-formed hints). Smoke test: unguarded capital hint first, click selects the city (`artifacts/screenshot-advisor.png`), collapsing is saved and empties the list.
- Status: `npm run check` green (105 logic tests + smoke).

## 2026-11-18 – War timeline (v0.32.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.26.0–v0.32.0) is ahead of `main` (v0.25.0) – please merge it.
- Starting state green (101 logic tests + smoke).
- Phase 15 (war stories, own improvement), third task. The statistics showed numbers and a chart, but not *how* the war went; now they tell the story.
- `MILESTONES` in `rules.js` (kinds with icon and name, `limit` 60, `keep`, `fallKills` 2, `leadRatio` 1.5, `leadMin` 10). In `game.js`: `addMilestone` (stores `{ turn, kind, player, text, seen }`, `seen` like chronicle entries under fog; when full, the oldest ordinary entry is dropped, first blood / first hero / capital / victory stay), `killMilestones` (first kill of the game; a named hero with 2+ kills that falls – also by a counterattack), first hero of each side in `gainXp` (later heroes are too common to list), captures in `moveUnit` (neutral / enemy city / enemy capital), victory in `checkWinner`. `leadChanges(history)` derives "army pulls ahead" entries from the history (no stored state), `timelineFor(state, viewer)` merges both and hides what the viewer didn't witness until the game ends. `whose()` gives "your" / "the AI's" for the texts. `stateProblem` validates the list.
- UI: "War timeline" section in the statistics between the charts and the hall of fame (turn, side dot, icon, text; capital and victory bold, leads italic; scrolls to the newest entry), small coloured triangles under the strength chart with the story as tooltip (`chartSvg` option `marks`). Help text updated.
- Tuning: in a first version every promotion and every fallen hero was listed – 30–60 entries per game; with "first hero only" and "2+ kills" a typical AI-vs-AI game has 14–19.
- State structure: `state.version` 25 (`milestones`); old games start with an empty timeline.
- Tests: +2 logic (first blood once, famous fallen hero vs. 1-kill hero, counter-kill, only the first hero, neutral capture, capital + victory with exact texts; leads from history incl. tiny armies, fog hiding until game over, merge order, HTML escaping and empty text, chart marks, cap keeps first blood, save/import, 7 bad values, migration, 2 real AI-vs-AI games). Smoke test: after the played-out game the timeline has first blood and ends with "won the war", the chart has markers (`artifacts/screenshot-timeline.png`).
- Status: `npm run check` green (103 logic tests + smoke).

## 2026-11-17 – Inspiration (v0.31.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.26.0–v0.31.0) is ahead of `main` (v0.25.0) – please merge it.
- Fix first: the starting state was red – the smoke "army panel" check failed because the hero smoke test left rows in the closed panel and reopening it raced the toggle redraw. `updateArmy` now clears the list when the panel is closed (no stale rows flash on reopening either). Separate commit.
- Phase 15 (war stories, own improvement), second task. Heroes had a name but no effect beyond their rank; now they matter on the battlefield, which rewards keeping them alive and at the front of a group.
- `INSPIRE` in `rules.js` (`defBonus` 0.1, `range` 1). In `game.js`: `inspiredBy` (highest-ranked adjacent own named unit, not itself), `inspireBonus`, `inspiredUnits`; `defenseValue` multiplies by it, so attacks, counterattacks, previews and the AI's combat estimates all count it automatically. `previewAttack` returns `inspired`, `unitSummary` adds the note "inspired by Ivo +10 %".
- UI: hero panel line "Inspires 2 units next to it (+10 % defense)", gold chevron badge on the units the selected hero inspires, attack label "· target inspired (defense +10 %)", tooltip note. Help text updated.
- Balance (20 AI-vs-AI games, Medium): average game 21 turns (22 without inspiration), wins 9 : 11; no stalemates.
- No state structure change (`state.version` stays 24).
- Test adjusted (not weakened): "repair: the AI walks back …" needed ≥ 1 AI repair in 3 fixed seeds; with the slightly different battles none of the three repaired any more, so it now plays 6 seeds (the original 3 plus 3, 4, 10) with the same ≥ 1 requirement.
- Tests: +1 logic (unnamed veteran doesn't inspire, hero not itself, enemies not, exact defense multiplier, preview and counter, summary note, no stacking/highest rank, range, real attack equals preview). Smoke test: a spearman next to the selected hero is inspired, panel line, tooltip (`artifacts/screenshot-inspire.png`).
- Status: `npm run check` green (101 logic tests + smoke).

## 2026-11-17 – Heroes and hall of fame (v0.30.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.26.0–v0.30.0) is ahead of `main` (v0.25.0) – please merge it.
- Phase 14 was done, so I opened phase 15 (war stories, own improvement). Veterans were just a star on a token; now a unit that survives long enough becomes a character you care about, which makes keeping wounded veterans alive (rest, swap, infirmary) feel worth it.
- `HEROES` in `rules.js` (`minRank` 1, `hallSize` 3, 30 invented names). In `game.js`: `unitTitle` ("Aldric (Warrior)"), `heroName` (reproducible from seed and unit id, skips names of living and remembered units, "Aldric II" when all are taken), `nameHero` (called on promotion in `gainXp`, in `spawnUnit` for academy recruits, and in the migration), `rememberHero` (named units that fall or are disbanded go to `state.fallen`), `hallOfFame(state, player)` (named units and anyone with kills, by kills, then XP). `attack` counts `unit.kills` for the killer – also for a defender whose counterattack kills – and the attack/ruin events carry name and kills, so replay is exact. Chronicle: "Warrior promoted to Veteran – now known as Ivo", "Ivo (Warrior) destroyed …". `unitSummary` / `armyOverview` gained `hero` and `kills`. `stateProblem` checks names, kills and `fallen`.
- UI: the gold name before the type in the unit panel, kills on the rank line, name and kills in the tooltip and the army list; "Hall of fame" under the statistics table (`hallOfFameHtml` in `stats.js`, names escaped) – the AI's side reads "Revealed when the game ends" until then, so it doesn't give away its army. Help text updated.
- State structure: `state.version` 24 (`fallen`, optional `unit.name`, `unit.kills`); migration names veterans already in the field.
- Tests: +2 logic (promotion names, kills, log, replay, reproducible names, academy spawn named, fallen and disbanded heroes remembered, counter-kill counted, numeral when names run out; hall of fame order/limit/sides, HTML hiding and escaping, summary and army fields, save/import, bad values, migration, 2 AI-vs-AI games: unique names, only veterans named, `stateProblem` clean). Smoke test: a kill promotes a unit, name in the panel and army list (`artifacts/screenshot-hero.png`); the game-over statistics show the hall of fame with both sides.
- Status: `npm run check` green (100 logic tests + smoke).

## 2026-11-16 – Animation speed (v0.29.0, same run as sentry and wall volley)
- Phase 14, third task of this run. The AI turn always played at one fixed speed; animations could only be skipped per turn (click / Esc) or switched off by the operating system's "reduce motion" setting. Experienced players want them faster, some want none.
- `ANIM_SPEEDS` in `rules.js` (normal ×1, fast ×0.4, off). Pure helpers in `game.js`: `animSpeedOf(id, reducedMotion)` (a valid saved choice wins; otherwise "reduce motion" → off, else normal) and `nextAnimSpeed`. It's a viewer preference stored with the other preferences in localStorage, not game state (`state.version` stays 23).
- UI: a ▶ / ⏩ / ⏸ icon button in the header next to sound, key A (shortcut overlay); switching to off also finishes a running animation. Help text updated. `window.__game.animSpeed()` for tests.
- Tests: +1 logic (order, multipliers, defaults with/without reduce motion, explicit choice wins, broken pref, cycle, key A; the shortcut uniqueness check now also covers W and A). Smoke test: the button switches to fast (icon, speed, saved preference), A to off and back to normal. Checked the header at 390 px: the extra button fits on the first row.
- Status: `npm run check` green (98 logic tests + smoke).

## 2026-11-16 – Wall volley (v0.29.0, same run as sentry)
- Phase 14, second task of this run (the version was bumped once for the run). Walls only helped a garrison that was attacked, so a besieger could sit next to a city for free – in AI-vs-AI games two of 20 matches ended in a 150-turn stalemate this way. Now walls fight back a little.
- `VOLLEY` in `rules.js` (`damage` 2, `range` 1, `minHp` 1). In `game.js`: `volleyTarget` (owned city with walls; enemy units within range above `minHp`; weakest first, then lowest id) and `cityVolleys`, called at the start of `endTurn` for the player ending the turn – one shot per walled city, no counterattack, never below 1 HP (walls harass, they don't kill, so no XP/kill bookkeeping is needed). New replayable `volley` event (`applyEvent` sets the HP), chronicle entry seen by both sides, `turnReport` counts the victim's unit as wounded. `threatTiles` adds +1 on tiles next to a known enemy walled city, so both the T overlay and the AI's danger map (archers and catapults keep out) know about it. Walls' description updated.
- Balance (20 AI-vs-AI games, Medium): 86 volleys; both former 150-turn stalemates now end (average game 20 turns instead of 34), wins 9 : 11.
- UI: the player's own volleys play right after "End turn" (a stone flies on an arc from the city, then a "−2 ▣" floater, `hit` sound); the AI's volleys are appended to the AI-turn animation and report. Help text updated.
- No state structure change (`state.version` stays 23).
- Tests: +2 logic (weakest target, damage, one shot per city, exact event, sound, chronicle, replay, turn report for victim and shooter, silent on the other player's turn, minHp – 2 HP takes 1, 1 HP is skipped for the next target; own units / out of range / no walls / neutral / other player's turn don't shoot, threat overlay +1 only for known enemy walls and not on the city tile, 3 real AI-vs-AI games: volleys only from walled cities of the player ending the turn and never kill). Smoke test: walls + an AI warrior next to the capital, end turn, mid-flight screenshot (`artifacts/screenshot-volley.png`), chronicle line, threat overlay around the AI's walled capital.
- Small fix: the smoke test's "end-turn reminder" comment was lost in the previous commit; restored.
- Status: `npm run check` green (97 logic tests + smoke).

## 2026-11-16 – Sentry (v0.29.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.26.0–v0.29.0) is ahead of `main` (v0.25.0) – please merge it.
- Phase 13 was done, so I opened phase 14 (command comfort, own improvement). A unit guarding a pass or healing behind the lines had to be skipped by hand every turn (Tab kept returning to it, the end-turn button kept counting it); fortify was the only way to silence it, and it can't be used after moving and never wakes up.
- `SENTRY` in `rules.js` (`radius` 2). In `game.js`: `canSentry`, `sentry`, `checkSentries`, `SENTRY_TEXT`. `unit.sentry` is `'watch'` (healthy) or `'heal'` (wounded – "rest until healed"). Going on watch costs no moves and cancels a move/explore order; the unit can still be clicked and moved. `activeUnits` (Tab, end-turn reminder) skips it, `unitStatus` gives the new army status `sentry` ("on watch", between fortified and done). `runOrders` first calls `checkSentries`: a visible enemy within 2 tiles → `alert`, a resting unit back at full HP → `healed`. Every action that ends fortify also ends the watch (move, swap, attack, fortify, upgrade, move order, explore, pillage, repair, road; also in `applyEvent` replay); `cancelOrder` is the "Wake up" button. `stateProblem` rejects other values. The AI doesn't use it.
- UI: "👁 Sentry" / "👁 Rest until healed" button in the unit panel, key W (shortcut overlay), panel line with "✖ Wake up", a small eye badge on the unit (green-tinted while resting), "on watch" / "resting" in the tooltip of own units, banner lines "Archer on watch spotted an enemy nearby." / "Warrior is fully healed and ready.". Help text updated.
- State structure: `state.version` 23 (optional `unit.sentry`), trivial migration.
- Test adjusted (not weakened): the army overview test's expected `counts` now include the new `sentry: 0` status.
- Tests: +2 logic (watch costs no moves, not twice, Tab/army/summary, quiet turns keep it, an adjacent enemy wakes it as `alert` and it is ready again, keys W; rest until healed wakes as `healed`, a far enemy doesn't wake it, move/attack/fortify/cancel/move order wake it, sentry cancels a move order, replay clears it, who can't – enemy unit, fortified, game over – save/import, bad value, migration). Smoke test: rests a wounded unit with the panel button (Tab moves on, end-turn count drops), W puts the next on watch (`artifacts/screenshot-sentry.png`), after the AI turn the healed unit wakes and the banner says so.
- Status: `npm run check` green (95 logic tests + smoke).

## 2026-11-16 – Road building (v0.28.0, same run as swap places)
- Phase 13 (logistics, own improvement), second task of this run (the version was bumped once for the run, as `CLAUDE.md` asks). Roads came only with the map; now the player can shape the network – e.g. a fast lane from the capital to the front, or through forest and hills where a road helps most (cost 2 → ½).
- `ROADWORK` in `rules.js` (`gold` 4, `aiReserve` 16). In `game.js`: `canBuildRoad(state, unit, { affordable })` (own unit of the current player of any kind, hasn't attacked, a move left, roadless non-city tile in its own territory), `roadLinks` (road tiles / cities next to a tile), `buildRoad` (sets `tile.road` and `tile.roadBuilt`, −4 gold, the unit's turn ends, fortify / orders cleared, chronicle entry). New replayable `road` event (floater "🛤 road built", the `build` sound). Not undoable. A built road is an ordinary road: both sides use it, bridges over rivers appear when both banks have a road.
- AI: `layRoad` at the end of its turn – with at least 16 + 4 gold, one idle unit a turn (moves left, nothing else to do) builds where the road joins its network (next to a road or own city), preferring links between two pieces and costly terrain, never with a visible enemy within 2 tiles. Rare in practice (~1.5 roads per AI-vs-AI game on Medium) – AI units seldom stand idle, which is fine: roads are mostly a player tool.
- UI: "🛤 Build road (4 gold)" button in the unit panel (disabled when short of gold), key B, the tile panel says "built road". Help text and shortcut overlay updated.
- State structure: `state.version` 22 (optional `tile.roadBuilt`), trivial migration.
- Test adjusted (not weakened): the smoke "Same map again" check now also removes built roads (`roadBuilt`) before comparing maps, because road building is a third thing a game may change on its map.
- Tests: +2 logic (gold, turn spent, cheaper step next to the capital, event replay, not undoable, sound, save/import keeps the road, migration, keys B; who can't – no gold, attacked, no moves, not own turn, already a road, in a city, outside own territory; disabled-button case; the AI keeps its reserve, doesn't build next to an enemy, builds otherwise; AI-vs-AI games build roads without going under the reserve). Smoke test: a warrior next to the capital builds a road with the panel button, checks gold, tile and chronicle (`artifacts/screenshot-road.png`).
- Small fix: the unit panel said "already attacked" also after pillage, repair or road building (they end the turn the same way); a unit with no moves left now reads "done for this turn".
- Status: `npm run check` green (93 logic tests + smoke).

## 2026-11-16 – Swap places (v0.28.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.26.0–v0.28.0) is ahead of `main` (v0.25.0) – please merge it.
- Phase 13 (logistics, own improvement), new task. A wounded unit at the front with a fresh one right behind it could only get out by walking around – often impossible in a narrow pass or next to a river. Now the two can trade tiles.
- In `game.js`: `canSwap` (both own units of the current player, neighbours, both with a move left and not having attacked, scouts never into a foreign city), `swapPartners`, `swapUnits`. Each unit pays the step cost into the other's tile (with any points left a single step is always allowed, as for a normal first step); fortify, move order and explore end for both; chronicle "Warrior and Spearman swapped places". It emits two one-step `move` events marked with `swap` (partner id), so replay, animation, sounds and last-seen markers work unchanged; `isUndoableMove` accepts exactly such a pair, so Z undoes a swap that revealed nothing.
- AI: `relieveWounded` in `ai.js` – a wounded unit with a visible enemy next to it swaps with a healthy (≥ 60 % HP) melee neighbour that is not a garrison and stands on a quieter tile, then retreats from there with what is left of its moves. ~2 swaps per game in 30 AI-vs-AI games on Medium.
- UI: "⇄ Swap places" button in the unit panel (names the partner when there is only one; then it swaps at once), key S. With more partners the panel says "Tap a unit with a blue ring" and the partners get a light-blue dashed ring with two arrows; any other tap or Esc cancels. Picking is an explicit mode, so touch needs no second tap. Help text and shortcut overlay updated.
- No state structure change (`state.version` stays 21).
- Tests: +2 logic (positions, step costs, orders/fortify cleared, log, event replay, undoable only as a marked pair; who can't – no moves, attacked, not neighbours, enemy, not own turn, game over, itself; `decideTap` swap / cancel and normal selection without picking, key S; the AI relieves a wounded warrior with a healthy spearman, but not with a hurt one, a garrison, or without an enemy next to it). Smoke test: three own units, S starts picking (`artifacts/screenshot-swap.png`), a click swaps, Z undoes.
- Status: `npm run check` green (91 logic tests + smoke).

## 2026-11-16 – Rally points (v0.27.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.26.0–v0.27.0) is ahead of `main` (v0.25.0) – please merge it.
- Phase 12 was done, so I opened phase 13 (logistics, own improvement). Sending every new recruit to the front took a selection and a click each turn; now a city can stream its recruits to a flag.
- In `game.js`: `rallyPath` (cheapest path over explored passable tiles, units ignored), `canRally`, `setRally`, `clearRally`, `rallyTarget` (the flag, or – when an own unit already stands there – the nearest free reachable tile in rings 1–2, in a fixed order). `buyUnit` gives the recruit `goto` to that target; `spawnUnit` got an optional `extra` merged into the unit before the spawn event, so the replayed event carries the order. The recruit has no moves on the turn it is bought, so it walks off via the existing `runOrders` at the start of the next turn (and stops like any order when an enemy is in sight). Capturing a city deletes `city.rally` (also in `applyEvent`). `stateProblem` rejects a flag off the map. The AI doesn't use flags (it moves its own recruits).
- UI: "Rally point" section in the own city panel – "🚩 Set rally point", then a click on a known tile sets it (hovering previews a dashed white route; any other click or Esc cancels); with a flag: "🚩 New units march to the flag N tiles away by themselves", "Move flag" / "✖ Remove". Key G. Red pennant flags drawn on the map for all own rally points, the route for the selected city. Help text and shortcut overlay updated.
- State structure: `state.version` 21 (optional `city.rally`), trivial migration.
- Tests: +2 logic (valid/invalid flag tiles, path shape, recruit gets the order incl. event replay, walks there over turns and arrives, taken flag → neighbour tile, save/import incl. a broken flag, clear, not on the other player's turn, migration; capture removes the flag also on replay, fog: no flag in unexplored land, `decideTap` picking actions, key G). The shortcut test also checks G is claimed once. Smoke test: selects the capital, sets the flag with the panel button and a map click, checks panel text, recruits with key 1, checks the order (`artifacts/screenshot-rally.png`), ends the turn and checks the recruit left the city.
- Status: `npm run check` green (89 logic tests + smoke).

## 2026-11-16 – Repair pillaged resources (v0.26.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". Thanks for merging v0.25.0 into `main`; `dev` now only adds v0.26.0 on top.
- Phase 12 (economy war, own improvement), new task. After pillage the victim could only wait 4 turns; now guarding and recovering resources is an active choice: spend a unit's turn and a little gold to get the income back right away.
- `REPAIR` in `rules.js` (`gold` 3). In `game.js`: `canRepair(state, unit, { affordable })`, `repair`. A unit of the current player of any kind (scouts too – no capture involved) that hasn't attacked and has a move left, standing on a pillaged resource in its own territory, pays 3 gold; `pillagedUntil` is removed (income / horse discount back at once), the unit's turn ends, fortify / move order / explore cleared. New `repair` event (replayable incl. the gold, floater "🔧 repaired", new synthesized hammer-and-ring `repair` sound), chronicle entry. Not undoable (extra event). A repaired resource can be pillaged again.
- AI: `repairGoals` in `ai.js` – own resources pillaged for 2+ more rounds within 3 tiles are movement goals (weight 0.9, scouts too; like ruins and pillage goals they don't stop exploring); a unit with nothing to attack or pillage repairs where it stands, before or after moving. 3 repairs in 3 AI-vs-AI test games.
- UI: "🔧 Repair (3 gold)" button in the unit panel (disabled when short of gold), key R (shortcut overlay), the tile panel of an own pillaged resource says a unit standing there can repair it. Help text updated.
- No state structure change (`state.version` stays 20).
- Tests: +2 logic (gold, income and discount return at once, event replay, not undoable, sound, can be pillaged again, scouts can repair; who can't – no gold, attacked, no moves, not own turn, nothing pillaged, enemy territory; orders cleared, key R; AI repairs where it stands, goals only for own resources pillaged long enough and nearby, real AI-vs-AI games repair and never go into debt). Smoke test: the player's pillaged resource is repaired with the panel button, checks gold and chronicle (`artifacts/screenshot-repair.png`).
- Status: `npm run check` green (87 logic tests + smoke).

## 2026-11-15 – Pillage (v0.25.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.25.0) is far ahead of `main` (v0.8.0) – please merge it.
- Phase 11 was done, so I opened phase 12 (economy war, own improvement). Resources were only ever a passive bonus; now they are something to raid and to guard, which gives fast units a job besides charging.
- `PILLAGE` in `rules.js` (`gold` 6, `turns` 4). In `game.js`: `isPillaged`, `pillageTurnsLeft`, `canPillage`, `pillage`. A unit of the current player that is not a scout (`noCapture`), hasn't attacked and has a move left, standing on a working resource in another player's territory (not own, not neutral), plunders it: +6 gold, the unit's turn ends (fortify / move order / explore cleared), `tile.pillagedUntil` is set so the owner misses exactly 4 of its own turns (+1 round when the owner moves before the raider in a round). A pillaged gold mine gives no income, pillaged horses give no discount (`cityIncome`, `unitCost`). At the start of a round recovered tiles drop the field. New `pillage` event (replayable, floater "🔥 pillaged +6", synthesized crackle sound for the raider, the `bane` sound for the victim), chronicle entry seen by both sides. The enemy turn report counts pillaged resources ("A resource of yours was pillaged.", red ✕ on the tile).
- AI: `pillageGoals` in `ai.js` – known working enemy resources within 4 tiles are movement goals (weight 0.95, not for scouts; like ruins they don't stop exploring); a unit with nothing to attack pillages where it stands, before or after moving. In 20 AI-vs-AI games on Medium: ~2.75 pillages per game.
- UI: "🔥 Pillage (+6 gold)" button in the unit panel, key P (shortcut overlay), a burning ash marker over the resource on the map, "🔥 Pillaged – out of use, works again in N rounds" in the tile panel, "(🔥 pillaged, N more)" in the city's resource list. Help text updated.
- State structure: `state.version` 20 (optional `tile.pillagedUntil`), trivial migration.
- Test adjusted (not weakened): the smoke "Same map again" check now also strips `pillagedUntil` before comparing maps, because pillage is now a second thing a game changes on its map (the AI raided during the simulated game).
- Tests: +2 logic (gold, lost income and discount, event replay, not undoable, exactly 4 missed incomes for both orders of play, recovery removes the field, turn report and text, who can't – scout, attacked, no moves, not own turn, own/neutral territory, no resource – orders cleared, migration; the AI pillages where it stands, gets goals only for working enemy resources within range, real AI-vs-AI games keep `pillagedUntil` in range). Smoke test: button pillages the AI's gold mine, P its horses, checks gold, chronicle and tile panel (`artifacts/screenshot-pillage.png`).
- Status: `npm run check` green (85 logic tests + smoke).

## 2026-11-15 – Auto-explore (v0.24.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.24.0) is far ahead of `main` (v0.8.0) – please merge it.
- Phase 11 (exploration, own improvement), new task. Sending a scout around the fog took a click per turn; now it can be sent once.
- `EXPLORE` in `rules.js`. In `game.js`: `exploreTarget` (Dijkstra over explored tiles only, avoiding foreign cities and visible enemies; score = unexplored tiles in sight from the tile, + 6 for a believed ruin, divided by 1 + cost in turns; deterministic), `canExplore`, `setExplore`, `followExplore` (up to 3 legs a turn, re-picking the target after each leg; if no tile of the route is reachable this turn – e.g. an own unit on the first step – it gets as close as it can). `runOrders` walks exploring units at the start of the turn like move orders; an enemy within 2 tiles ends the order ('interrupted'), so does "nothing left" ('done'). A manual move, fortify and cancel end it; `unitStatus` counts an exploring unit as marching.
- Simulation (warrior / scout, 6 seeds × 3 sizes, no enemies): always ends with 99–100 % of the map explored (scout on Medium in 11–17 turns).
- UI: "🧭 Explore" button in the unit panel (only with fog and something left to find), key X, "Exploring the fog" line with "✖ Stop exploring", small compass badge on the unit, "exploring" in the unit tooltip, banner when a unit stops or has nothing left. Help and shortcut overlay updated.
- State structure: `state.version` 19 (optional `unit.explore`), trivial migration.
- Test adjusted (not weakened): the shortcut test used `x` as an example of an unbound key; it now uses `q`, and `x` joined the "claimed by exactly one entry" check.
- Tests: +2 logic (route over explored tiles only, walking turn by turn on 2 seeds until 'done' with no foreign city ever entered and explored land never shrinking; enemy interrupt, cancel by move/cancel/fortify, not on the AI's turn, a ruin attracts with the bonus and gets looted, nothing without fog, key X, migration). Smoke test: panel button sends the unit (moved, saw new land, panel text), X sends the next one (`artifacts/screenshot-explore.png`).
- Status: `npm run check` green (83 logic tests + smoke).

## 2026-11-14 – Ancient ruins (v0.23.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.23.0) is far ahead of `main` (v0.8.0) – please merge it.
- Phase 10 was done, so I opened phase 11 (exploration, own improvement). Exploring the fog had no reward of its own and scouts were only eyes; now there is something to find.
- `RUINS` in `rules.js`. `placeRuins` in `map.js` (own RNG, so terrain, cities, roads, rivers and resources stay the same for all seeds): ruins come in pairs – one nearer each capital, at about the same distance from it – 1 pair on Small, 2 on Medium, 4 on Large; on passable land, not on resources, ≥ 3 from capitals, ≥ 2 from cities, ≥ 3 apart, reachable.
- `exploreRuin` in `game.js`: the first unit (any type, scouts too) to end its move on a ruin explores it. The reward depends only on seed and tile (`ruinKind`): **Treasure** +15 gold (weight 3), **Forgotten drill yard** +3 XP (= Veteran, with the promotion heal; weight 2), **Old map** reveals the land within 4 tiles (weight 2; treasure instead without fog), **Wandering warriors** a free Warrior next to the explorer (weight 2; treasure if no free tile). New `ruin` event (replayable by `applyEvent`, own synthesized "discover" sound, floater "Ruins: +15 gold" etc.), chronicle entry seen only by those who saw it.
- Fog: `tile.ruinGone` lists the players who know a ruin was looted; `ruinBelieved(state, q, r, viewer)` – a ruin looted in the fog keeps showing for the other side until they see that tile again, so nothing leaks. `updateExplored` teaches it.
- AI: `ruinGoals` in `ai.js` – known (believed) ruins within 6 tiles become movement goals (weight 0.9) for all units incl. scouts; a ruin the AI knows is gone is not. Hard AI sees the truth.
- UI: violet disc with broken columns on the tile (top left, resources are top right); the tile panel says "Ancient ruins: …"; help text updated. Looting is not undoable (it's an extra event).
- State structure: `state.version` 18 (`tile.ruin`, `tile.ruinGone`), old maps get no ruins.
- Tests adjusted (rules changed, not weakened): the scout test now allows ruin goals next to explore goals ("scouts only explore (or loot ruins)"); the smoke "Same map again" check now compares maps with looted ruins put back, since looting is the only change a game makes to its map.
- Tests: +4 logic (fair placement on all sizes and seeds, deterministic; each reward incl. both fallbacks, event replay, not undoable, no second loot; looting in the fog: believed by the other side, hidden in the chronicle, learned on sight, AI goal appears/disappears, migration; AI armies loot ruins in real games). Smoke test hovers a ruin, checks the panel, moves a unit onto it, checks the chronicle (`artifacts/screenshot-ruins.png`).
- Status: `npm run check` green (81 logic tests + smoke).

## 2026-11-14 – Army panel (v0.22.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.22.0) is far ahead of `main` (v0.8.0) – please merge it.
- Phase 10 (clarity and feedback, own improvement), new task. With a bigger army it was hard to see who still needs orders and where everyone is; Tab only walks through ready units one by one.
- `unitStatus`, `unitWhere`, `armyOverview` and `ARMY_STATUS` in `game.js` (pure): every own unit gets a status – ready (same rule as Tab / `activeUnits`), marching (move order, no moves left), fortified, done – and a place in words ("in Oakford", "2 tiles from Oakford"). Only cities the player has explored are named, so the list never gives away a city in the fog. Rows are sorted ready → marching → fortified → done, then by id.
- UI: a collapsible "Army" panel at the top of the side panel. Its summary shows "5 units · 2 ready" even when closed; open, each row has the unit symbol, name with rank stars, place, HP (red when wounded) and a status badge (ready in gold, done faded). Clicking a row selects the unit (and the city under it); on a phone with the zoomed map the frame scrolls to the unit. Rows are disabled during animations, the list is redrawn only on change. Help text updated.
- No state structure change (`state.version` stays 17).
- Tests: +1 logic (statuses and their order, ready rows = `activeUnits`, enemy units not listed, place texts incl. "1 tile from", a fogged enemy city is never named, without fog it is, empty army, JSON). Smoke test opens the panel with a fortified unit and a wounded, finished veteran, checks rows, order, summary and HP text, clicks a row to select (`artifacts/screenshot-army.png`), then on a 390 px phone with the zoomed Large map checks that picking a unit scrolls it into the frame without horizontal page scroll (`artifacts/screenshot-army-mobile.png`).
- Status: `npm run check` green (77 logic tests + smoke).

## 2026-11-13 – Last-seen markers (v0.21.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.21.0) is far ahead of `main` (v0.8.0) – please merge it.
- Phase 10 (clarity and feedback, own improvement), new task. In the fog an enemy that steps out of sight simply vanished, so the player had to remember where it went. Now it leaves a marker.
- `SIGHTINGS` in `rules.js` (`maxAge` 3). `updateSightings(state, viewer, events)` in `game.js` keeps `state.sightings[viewer]`: enemy units in sight are remembered with type, HP and turn; a unit seen walking out of sight (a `move` event whose path leaves the visible tiles) is put on the first fogged tile of its path – where it was last seen heading, never where it really ended; a marker is dropped when its tile is in sight again, when the unit itself is seen again (it moves to the real position), or after 3 turns. `lastSeen`, `lastSeenAt`, `lastSeenText` for drawing and texts. Without fog or after the game ends there are none. Only things the player saw are stored, so nothing leaks (a marker may sit on a still-unexplored tile the unit was seen walking into; the tile stays dark).
- UI: the faded, dashed unit symbol in the owner's light colour with a small "?" badge; hovering it shows "AI: Horseman – last seen here 1 turn ago (HP 8/10)" in the tooltip and the side panel (so it works on touch too). Markers are hidden while the AI turn is animating. Updated after every player action, after the AI turn and after move orders walk on; undo restores them with the state. Help text updated.
- State structure: `state.version` 17 (`sightings`), migration from 16 gives empty markers.
- Tests: +2 logic (marker when our unit walks away, text, aging and forgetting at `maxAge`, walking out of sight puts the marker right after the last visible tile of the path, seeing the tile clears it, seeing the unit replaces it, no own units, no fog / game over gives none, JSON, migration; real AI turns on 3 seeds with the player moving: no marker ever on a tile in sight or older than 3 turns). Smoke test makes an AI horseman step from a visible tile into the fog, checks the single marker, the tooltip and the panel text, and saves `artifacts/screenshot-lastseen.png`.
- Status: `npm run check` green (76 logic tests + smoke).

## 2026-11-13 – Enemy turn report (v0.20.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.20.0) is far ahead of `main` (v0.8.0) – please merge it.
- Phase 9 was done, so I opened phase 10 (clarity and feedback, own improvement). The AI turn animates fast and a lot happens around the map; now it's clear afterwards what it cost you.
- `turnReport(before, events, viewer)` in `game.js` (pure): replays the enemy turn's events on a copy of the state from before it and counts own units lost (by type), own units wounded (and still alive), attackers that fell to counterattacks and own cities lost, plus `spots` (tiles of the losses). Only things the player always knows about are counted, so nothing hidden in the fog leaks. `reportText()` makes one sentence ("Enemy turn: you lost Warrior ×2 and the city Oakford. 1 unit was wounded."), `reportIsBad()` decides the colour.
- UI: the existing notice bar below the header shows the report after the AI turn (together with a random event or stopped move orders), red when something was lost, green when only attackers fell; nothing when the enemy didn't touch you. Tiles of the losses get a small red ✕ until the turn ends. `showNotice` was split (`happeningText`). Help text updated.
- No state structure change (`state.version` stays 16); the report and marks live only in memory.
- Tests: +2 logic (losses/wounded/fallen/spots from a staged turn, a wounded-then-destroyed unit counts only as lost, a captured city incl. "your capital", the enemy's own view is empty, texts; real AI turns on 3 seeds: reported losses = actual drop in own units and cities). Smoke test stages an AI horseman killing a unit, checks the red banner and the ✕ mark at 390 px without horizontal scroll, and that ending the turn clears it (`artifacts/screenshot-report.png`).
- Status: `npm run check` green (74 logic tests + smoke).

## 2026-11-12 – Cavalry charge (v0.19.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.19.0) is far ahead of `main` (v0.8.0) – please merge it.
- Phase 9 (battlefield tactics, own improvement), new task. `CHARGE` in `rules.js` (`types` ['horseman'], `minMoves` 2, `atkBonus` 0.25, `blockedBy` ['forest']). `movesSpent`, `chargeReady`, `chargeBonus` in `game.js`: a horseman that has spent at least 2 move points this turn before attacking gets +25 % attack; no charge against a defender in forest. Adds to flank and high ground (`1 + flank + high + charge`), never to the counterattack. `previewAttack` returns `charge`, so the real attack, the UI and the AI use the same number. Spearmen keep their double strength against horsemen, so a charge into spears is still a bad idea.
- UI: the attack tooltip / touch confirmation appends "· charge +25 %"; the unit panel shows "charge ready (+25 %)" in orange; the tile panel for forest says "no cavalry charge". Help text updated.
- AI: `planStrike` now sets the tentative `movesLeft` along with the tentative position when it evaluates strike tiles, so it sees the charge bonus of a longer approach (before, previews from other tiles silently assumed no movement spent).
- Smoke test: the AI horsemen now hit harder, so on seed 12345 the passive player lost all units in the first 5 turns and the "Tab selects a unit" step had nothing to select. I changed the starting seed of that section to 54321 (player still has a unit at turn 6); the check itself is unchanged.
- No state structure change (`state.version` stays 16).
- Tests: +2 logic (no charge when fresh or after 1 move point, other types never, not into forest, a real 2-tile move then attack deals the previewed charged damage with no stronger counter, spent after attacking; the AI horseman rides up 2 tiles and strikes with the charge). Smoke test makes the flanking attacker a horseman with 2/4 moves, checks the tooltip and the panel, and saves `artifacts/screenshot-charge.png`.
- Status: `npm run check` green (72 logic tests + smoke).

## 2026-11-12 – High ground (v0.18.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.18.0) is far ahead of `main` (v0.8.0) – please merge it.
- Phase 9 (battlefield tactics, own improvement) got a new task. `HIGH_GROUND` in `rules.js` (`atkBonus` 0.2, `terrain` ['hills']). `highGroundBonus` in `game.js`: an attacker standing on hills that attacks a unit not on hills gets +20 % attack – melee and ranged alike. It adds to the flank bonus (`1 + flank + high`) and, like flanking, doesn't boost the counterattack. `previewAttack` returns `high`, so the real attack, the UI and the AI use the same number.
- UI: the attack tooltip / touch confirmation appends "· high ground +20 %"; the tile panel for hills says "high ground (attack +20 % against units below)". Help text updated.
- AI: no special code – `planStrike` evaluates attacks from every reachable tile via `previewAttack` and already liked hills for their defense, so it now picks hilltop strike positions a bit more often.
- Small cleanup: the `RIVER` constant in `rules.js` was separated from its comment by `FLANK`; moved back.
- No state structure change (`state.version` stays 16).
- Tests: +1 logic (bonus only from hills against a unit below, not hills vs. hills, not on the counter, ranged attackers too, stacks with flanking, the real attack deals the previewed damage). Smoke test turns the flanking attacker's tile into hills, checks the tooltip and saves `artifacts/screenshot-highground.png`.
- Status: `npm run check` green (70 logic tests + smoke).

## 2026-11-11 – AI lines up flanking attacks (v0.17.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.17.0) is far ahead of `main` (v0.8.0) – please merge it.
- Follow-up to flanking (phase 9). Before, AI melee units moved and attacked one at a time, so the first attacker on a target never had a flank bonus. Now `planStrike(…, { lineUp })` only moves a melee unit into its strike position and returns the plan `{ unitId, targetId, damage }`; `strikeLinedUp` makes the attacks after all units have acted, in plan order, so every strike counts the others standing next to the target.
- To keep focus fire: later plans judge targets by the HP left after the already lined-up hits (`pendingDamage`), skip targets those hits already destroy, and a strike that kills on its own is made at once. If the planned target is gone or the attack no longer pays off, the unit takes its best other attack. Archers, catapults, garrisons and retreating units behave as before.
- A first version without the pending-damage estimate was clearly worse (small 52 : 63, medium 50 : 66) – it spread damage instead of finishing units. Final version, new vs. previous AI, both sides of each seed, Normal, fog: Small 99 : 99, Medium 102 : 96 (100 seeds each), Large 30 : 28 (30 seeds) – neutral to slightly better in AI-vs-AI. Instrumented: average flank per AI melee strike went up by ~3 percentage points; against a human the AI now visibly surrounds a unit before hitting it.
- No state structure change (`state.version` stays 16), no UI change.
- Tests: +2 logic (three AI warriors line up around a tough spearman without attacking, the first strike carries +20 %, then all strike; a lone kill is made right away and a target doomed by lined-up hits isn't picked again).
- Status: `npm run check` green (69 logic tests + smoke).

## 2026-11-11 – Flanking (v0.16.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.16.0) is far ahead of `main` (v0.8.0) – please merge it.
- Phase 8 was done, so I opened phase 9 (battlefield tactics, own improvement) in the roadmap.
- `FLANK` in `rules.js` (`perUnit` 0.1, `max` 3). `flankers` / `flankBonus` in `game.js`: every other unit of the attacker's owner standing next to the defender adds +10 % attack, up to +30 %. Works for ranged attackers too (the flankers must be adjacent to the target, not to the archer). The counterattack is not boosted. `previewAttack` returns `flank`, so the real attack, the UI and the AI all use the same number.
- UI: the attack tooltip / touch confirmation says "Flanking attack (+20 %)" (or "Flanking attack across a river …"), and while a target is hovered or awaiting confirmation the flanking units get a small yellow ⚔ badge. Help text updated.
- AI: no special code – it evaluates attacks through `previewAttack`, so it profits from flanks it happens to have; it doesn't yet plan attack order to maximise them (possible follow-up).
- No state structure change (`state.version` stays 16). No existing test needed changing.
- Tests: +1 logic (no bonus alone, enemies and distant units don't count, +10 % per flanker capped at 3, damage never drops and counter never rises with more flankers, ranged attacker, the real attack deals the previewed damage). Smoke test sets up two flankers, checks the tooltip text and saves `artifacts/screenshot-flank.png`.
- Status: `npm run check` green (67 logic tests + smoke).

## 2026-11-10 – Disbanding units (v0.15.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.15.0) is far ahead of `main` (v0.8.0) – please merge it.
- Phase 8 had no open task, so I added one (own improvement): disbanding.
- `DISBAND` in `rules.js` (`refundShare` 0.4). `disbandRefund`, `canDisband`, `disbandUnit` in `game.js`: the current player can dismiss an own unit at any time during their turn (also after it has acted). In an own city it returns 40 % of the type's base price, rounded down (warrior 4, horseman 6, catapult 8 …); elsewhere, or in a foreign city, nothing. It frees the city tile for recruiting right away. New `disband` event (replayable; gold is not replayed, as for recruiting and upgrades), a "✖ disbanded +N" floater, a soft falling sound, and a chronicle entry that follows the fog rules.
- UI: "✖ Disband (+N gold)" button at the end of the unit panel; the first press turns it red ("Really disband?"), a second press within 4 s dismisses the unit. Key D does the same; added to the shortcut table / overlay and the help text.
- The AI doesn't disband (it has no upkeep to save and already retrains idle scouts).
- No state structure change (`state.version` stays 16).
- Tests: +3 logic (refund per type and always below the recruit price, removal, log, second disband refused, recruit right after, event replay and sound; no refund outside / in a foreign city; refused on the other player's turn, for an enemy unit, after game over, unknown id; the enemy doesn't see it in the fog), key D in the shortcut test. Smoke test disbands the retrained horseman from the panel: first press asks, second removes it and adds 6 gold (`artifacts/screenshot-disband.png`).
- Status: `npm run check` green (66 logic tests + smoke).

## 2026-11-10 – Unit upgrades (v0.14.0)
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` (v0.9.0–v0.14.0) is far ahead of `main` (v0.8.0) – please merge it.
- Phase 7 was done, so I opened phase 8 (own improvements) in the roadmap.
- `UPGRADES` / `UPGRADE` in `rules.js`: warrior → spearman or horseman, archer → catapult, scout → horseman. Price = recruit price of the new type in that city (barracks, faction and resource discounts apply) − base price of the old type + 2, at least 3.
- `upgradeOptions`, `upgradeCost`, `upgradeUnit` in `game.js`: only a unit of the current player standing in an own city that hasn't moved or attacked this turn (so not a unit recruited this turn; a fortified one may, and loses the fortification). It keeps its XP/rank and its share of HP (rounded up), and its turn ends. New `upgrade` event (replayable, animated with a "⇧ Horseman" floater, promote sound) and a chronicle entry.
- UI: an "Upgrade" block in the unit panel with price and the new type's stats; help text updated.
- AI (`upgradeSomething` in `ai.js`, with gold to spare above its usual reserve): a warrior in a city with a visible enemy horseman within 4 tiles becomes a spearman; a scout in a city with nothing left to explore becomes a horseman. Measured (new vs. previous AI, both sides of each seed, Normal, fog): Small 57 : 62, Medium 60 : 56 (60 seeds each) – neutral within noise, so it adds variety without changing AI strength.
- No state structure change (`state.version` stays 16).
- Tests: +3 logic (price formula, HP share and XP kept, turn ends, replay; refused without gold, after moving, when freshly recruited, outside or in a foreign city, on the other player's turn, wrong path; faction discount; AI upgrades only when it makes sense and has gold; AI vs AI games stay consistent). Smoke test retrains a veteran scout into a horseman from the panel (`artifacts/screenshot-upgrade.png`).
- Status: `npm run check` green (63 logic tests + smoke).

## 2026-11-09 – Map number and "Same map again" → v0.13.0
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives change the victory rules – they wait for your "more AI yes" / "scenarios yes". `dev` is now v0.13.0, several versions ahead of `main` (v0.8.0) – please merge it.
- Every game already had a seed; now it is visible as the **map number**: the side panel says "Map 123456789 · Difficulty: …". The new game dialog has a "Map" box: an optional map number (empty = random; invalid input is caught by the browser's form check, `pattern` 1–9 digits) and a "This map: N" button that fills in the current one. The same number on the same size always gives the same map, so maps can be shared.
- The game-over banner has **↻ Same map again**: restarts the identical starting game (map, size, factions, difficulty, fog, events).
- `parseSeed(text)` and `restartOptions(state)` in `game.js` (pure). `startNewGame` now keeps a given seed. A save from before factions existed restarts with the current rules (factions picked as for a new game).
- No state structure change. Help text updated.
- Tests: +1 logic (parsing incl. bad inputs; a game played for 6 turns restarts as exactly the fresh game on all sizes; defaults; pre-faction save). Smoke test: "This map" fills the number, an invalid number keeps the dialog open, 4242 starts map 4242, and "Same map again" after the played-out game gives turn 1 of map 7 with the same tiles and the map number in the panel.
- Status: `npm run check` green (60 logic tests + smoke).
- Run summary: phase 7 (own improvements) done – danger-aware AI, scout, map number. Version 0.13.0.

## 2026-11-09 – Scout
- New unit **Scout** (`Sc`, 8 gold): HP 6, attack 1, defense 1, move 3, sight 4. It can't capture: `noCapture` in `UNIT_TYPES`, `cityForbidden()` in `game.js` keeps it out of every foreign (enemy or neutral) city – `searchMoves` doesn't step into or through one, `planRoute` neither, so reach, paths, move orders and the threat overlay all follow automatically. Its own cities are fine.
- It is the 6th unit, so recruit keys 1–5 stay the same and key 6 recruits a scout (the shortcut table and the buttons are generated from `rules.js`). Help text updated.
- AI: wants exactly one scout while more than `SCOUT_WHEN_UNKNOWN` (100) passable tiles are still unexplored – in practice on Large maps on Easy/Normal, never on Hard (it sees everything). A scout's goals are only unexplored tiles; the danger logic treats it as fragile like an archer. Measured (new vs. previous AI, both sides of every seed): Medium 97 : 97 (100 seeds), Large 41 : 37 (40 seeds). A version that also scouted on Medium (share-based threshold) was slightly worse there (93 : 103), so it was dropped.
- No state structure change (a new unit type only).
- Tests: +1 logic (move 3 and sight 4, no entry or passage through a neutral city while a warrior still captures, own city allowed, the AI wants one scout on a large unknown map and only explores with it, not a second one, Hard knows everything). Smoke test recruits a scout with key 6 and checks the button description (`artifacts/screenshot-scout.png`).
- Status: `npm run check` green (59 logic tests + smoke).

## 2026-11-09 – AI weighs danger
- `dangerMap(state, me, know)` in `ai.js`: the threat map (`threatTiles`) seen from the AI's side – how many visible enemies could strike each tile next turn. Computed lazily once per AI turn and recomputed only after an enemy unit falls. `threatTiles` now takes an optional `know` ({ sees, knows }) so the AI can use its own knowledge (Hard sees everything, Normal/Easy respect the fog); the overlay still uses the player's view.
- `dangerPenalty` (weights in `DANGER`): archers and catapults fear any attacker, melee units only a second and further one (a pile-on), wounded units more, and a unit in an own city fears nothing. Used when the AI advances (`moveTowardsGoal`), retreats and picks the tile it strikes from (`planStrike`).
- Measured with a temporary AI-vs-AI script (new vs. previous AI, both sides of every seed, Normal, fog on): Medium 108 : 90 (100 seeds), Small 65 : 54 (60 seeds), Large 29 : 31 (30 seeds). A modest gain; more important for a human player: AI archers no longer walk up to be cut down.
- No state structure change.
- Tests: +1 logic (penalty values, danger map = threat map from the AI side, recomputed after a loss, an archer stays out of reach where the old logic walked in, a Normal AI fears no unseen enemy).
- Status: `npm run check` green (58 logic tests + smoke).

## 2026-11-09 – Threat overlay → v0.12.0
- **Still open for Vladimír:** more AI opponents and scenarios with their own objectives wait for your "more AI yes" / "scenarios yes". `dev` is now several versions ahead of `main` (v0.9.0–v0.12.0) – please merge it.
- `threatTiles(state, player)` in `game.js`: for every enemy unit the player can see, the tiles it could attack next turn (walk with full movement by the normal rules incl. terrain, rivers and our zone of control, then strike within range). Result = number of attackers per tile; only explored passable tiles, so nothing hidden is revealed.
- UI: the ⚠ button next to ♪ in the header or the T key shades threatened tiles red (darker where several enemies reach). The setting is remembered in the preferences. T added to the shortcut table / overlay, help text updated.
- No state structure change.
- Tests: +1 logic (warrior reach = distance 3 also after it has moved, archer reach 4, overlapping counts, mountain wall stops it, hidden enemies and unexplored tiles are never marked). Smoke test toggles with T and with the button (`artifacts/screenshot-threats.png`).
- Status: `npm run check` green (57 logic tests + smoke).
- Run summary: phase 6 (own improvements) done – zone of control, save files, threat overlay. Version 0.12.0.

## 2026-11-09 – Save to file / load from file
- New "Save file" panel in the sidebar: **⬇ Save to file** downloads the game as `hex-realm-turn-N-YYYY-MM-DD.json`, **⬆ Load from file** opens it again (also available in the new game dialog, which doubles as the main menu). Everything stays in the browser – no server.
- `exportGame` / `importGame` / `saveFileName` / `stateProblem` in `game.js`. A file is `{ format: 'hex-realm-save', gameVersion, saved, state }`; a bare state (as in localStorage) is accepted too. Import never throws: it reports invalid JSON, a foreign file, a save from a newer version, an unknown format or damaged contents (bad tiles, units off the map or on one tile, bad gold / current player…) and the current game stays. Older saves are migrated as usual. Pending animation events are not saved.
- No state structure change.
- Tests: +2 logic (export → import round trip incl. continuing the game, file name; broken / foreign / newer / damaged / old files). Smoke test clicks Save, checks the download, loads it back through the file input, tries a broken file and checks the panel at 390 px (`artifacts/screenshot-file.png`).
- Status: `npm run check` green (56 logic tests + smoke).

## 2026-11-09 – Zone of control
- New rule: a unit that steps onto a tile next to an enemy unit **it can see** must stop there (it can still attack); moving away from a starting tile inside the zone is free. Hidden enemies in the fog have no zone, so a unit stopping never reveals anything. `zocTiles(state, player)` in `game.js`; `searchMoves` doesn't expand from zone tiles, so `reachable`, `pathTo`, `moveUnit`, move orders and the AI all follow the rule automatically. Multi-turn routes (`planRoute`) ignore it – orders stop anyway when an enemy comes into sight.
- UI: reachable tiles in the zone get a small red stop sign; the mouse tooltip says "Enemy zone of control – the move ends here", the tile panel mentions it too. Help text updated.
- State: `state.version` 16 (`zoc`); saved games from before continue without the zone so their rules don't change.
- Tests: +2 logic (zone around a visible enemy, no walking past it, path never crosses the zone, leaving is free, moveUnit + attack after stopping; hidden enemy has no zone, migration). Smoke test selects a horseman near an enemy, hovers a stop tile and checks the tooltip (`artifacts/screenshot-zoc.png`).
- Status: `npm run check` green (54 logic tests + smoke).

## 2026-11-09 – Keyboard shortcuts → v0.11.0
- New `src/keys.js`: one `SHORTCUTS` table drives both the key handling (`keyAction`) and the overlay, so they can't disagree. Added to the structure list in `CLAUDE.md`.
- New: number keys 1–5 recruit the matching unit in the selected city (the numbers are shown on the recruit buttons, hidden on touch screens); `?` (or the "⌨ Keyboard shortcuts" button under "How to play") opens a list of all shortcuts, Esc or `?` closes it. Existing keys (Tab, Enter/E, Shift+Enter, F, Z, Esc) now go through the table; shortcuts with Ctrl/Cmd/Alt are left to the browser.
- Tests: +1 logic (every key maps to the right action, recruit numbers match the unit order, no key claimed twice). Smoke test recruits an archer with key 2 and opens/closes the overlay (`artifacts/screenshot-keys.png`).
- Status: `npm run check` green (52 logic tests + smoke).
- Run summary: phase 5 (own improvements) done – map resources, unit tooltip, keyboard shortcuts. Version 0.11.0. Vladimír will merge `dev` later.

## 2026-11-09 – Unit tooltip
- `unitSummary(state, unit)` in `game.js`: name, owner, HP, effective attack (rank) and defense where the unit stands (rank, terrain, own city / walls, fortify), range, move, rank, fortified / marching, plus the reasons for the defense bonus.
- Hovering any visible unit (own or enemy) shows it in the tooltip on two lines; a city under the unit adds a third line with the city summary. The attack preview still takes priority when the selected unit can attack the hovered one. On touch there is no hover – tapping a unit shows it in the panel as before.
- Tests: +1 logic (values match `defenseValue`, rank and fortify raise them, reasons for terrain / city with walls / fortify). Smoke test hovers an own unit and checks the tooltip (`artifacts/screenshot-unit-tip.png`).
- Status: `npm run check` green (51 logic tests + smoke).

## 2026-11-09 – Map resources
- `RESOURCES` in `rules.js`, `placeResources` in `map.js`, `cityResources()` in `game.js`. Two kinds on tiles near cities:
  - **Gold mine** (gold nuggets): +2 gold per turn for the city whose territory it is in (`cityIncome`).
  - **Horses** (horseshoe): horsemen recruited in that city are 4 gold cheaper (`unitCost`, stacks with barracks and the Horde bonus).
- Placement has its own RNG, so terrain, cities, roads and rivers stay the same for all seeds. For fairness both capitals get exactly one gold mine and one pasture 2 tiles away; each neutral city gets one random resource with a 2 in 3 chance, always clearly inside its own territory. Gold prefers hills, horses plains. Resources follow the city, so capturing a city with a mine is worth more.
- UI: marker in the upper right of the tile (only on explored tiles), hover text with the effect, the city panel lists the resources in its territory. Help text updated.
- State: `state.version` 15 (tiles may have `resource`), old maps have none.
- Tests: +1 logic (resources on passable non-city tiles inside some territory, capitals get one of each on all map sizes, determinism, income and horseman discount, migration).
- Status: `npm run check` green (50 logic tests + smoke).

## 2026-11-09 – More buildings (v0.10.0)
- At Vladimír's request, four new city buildings (`BUILDINGS` / `BUILDING_EFFECTS` in `rules.js`):
  - **Watchtower** (15 gold): the city sees 2 tiles farther (`citySight`).
  - **Infirmary** (20 gold): units in the city heal +3 more per turn (`cityHeal`), and plague in that city is contained (no damage).
  - **Temple** (25 gold): +1 gold per turn and the city never revolts, even without a garrison.
  - **Academy** (35 gold): units recruited in the city start with 3 XP, i.e. as Veterans (`spawnUnit` takes the XP, so the spawn event replays exactly).
- Contained plague / revolt events carry `reason` ('infirmary' / 'temple' / 'garrison'); the banner and chronicle say what stopped them.
- Each building has a small marker on the city (tower, sun, red cross, blue star). Help text updated; build buttons are generated from `rules.js` as before.
- AI: after market and barracks, with plenty of gold to spare (cost + 2× reserve) it builds an academy in the capital, temples in other cities and infirmaries. Measured with the temporary AI-vs-AI script (new vs. previous AI, 100 seeds × both sides): 99 of 198 decided games – neutral.
- No state structure change (buildings were already a list per city).
- Tests: +1 logic (sight, income, revolt and plague contained, extra healing, academy recruits are Veterans incl. event replay, cities without an academy recruit Recruits).
- Status: `npm run check` green (49 logic tests + smoke).

## 2026-11-09 – Multi-turn move orders → v0.9.0
- **Question for Vladimír (still open):** more AI opponents / scenarios with their own objectives change the victory rules – say "scenarios yes" or "more AI yes" if you want them. Please also merge `dev` into `main` (v0.9.0).
- `planRoute()` in `game.js`: cheapest route to any known tile using only what the player knows (explored tiles, blocked by enemies the player can see, own units can be walked through) plus the number of turns by the same rules as `reachable()`.
- `setOrder()` stores `unit.goto` and walks right away; `runOrders()` at the start of the player's turn walks each ordered unit to the farthest tile of the route reachable this turn (`followOrder`). The order ends when the unit arrives; it is cancelled when the way is blocked, when an enemy comes within 2 tiles in sight (before or after the step – the player decides), and by any manual move, attack, fortify or "✖ Cancel order".
- UI: hovering a known tile out of reach shows a dashed route with a "N turns" badge, a click (on touch: tap twice) gives the order. A far own city is still selected on click (recruiting); foreign cities can be marched to. The selected unit's current order is drawn faintly, the panel shows "➜ Marching to a target · N turns". Stopped orders are announced in the banner under the header. Help text updated.
- State: `state.version` 14 (optional `unit.goto`).
- Tests: +3 logic (route along neighbouring tiles, the turn estimate matches the real march over several turns, arrival clears the order; interruption by an enemy, cancelling by a manual move and `cancelOrder`, no route through unexplored tiles; tap → goto with touch confirmation, own vs. foreign city). Smoke test hovers a 3-turn target (`artifacts/screenshot-order.png`), gives the order by click and checks the unit walks on after the AI turn.
- Status: `npm run check` green (48 logic tests + smoke).
- Run summary: phase 4 (own improvements) is done – fortify, end-turn reminder, city borders, move orders. Version 0.9.0.

## 2026-11-09 – City borders and territory
- `territoryMap()` / `territoryOwner()` in `game.js`, `TERRITORY` in `rules.js`: every non-water tile up to 2 tiles from a city belongs to the nearest city (ties → lower city id). It only depends on city positions; the owner follows the city.
- Gameplay: a unit resting (not moved) in its own territory outside a city heals +2 instead of +1 (`endTurn`). Small, symmetric, gives borders a purpose and makes falling back home worthwhile; the AI's retreat logic benefits automatically.
- Drawing (`drawBorders` in `render.js`): a light tint of the owner's colour over the realm and a dashed border on edges towards another owner or no territory; neutral cities get a pale dashed border without tint. Dashes so borders can't be mistaken for rivers (solid double lines). Hovering a tile tells whose territory it is and the healing rule. Help text updated.
- No state change (computed from city positions).
- Tests: +1 logic (radius, no water, nearest city, coverage on all map sizes, owner follows the city, healing in vs. outside territory).
- Status: `npm run check` green (45 logic tests + smoke).

## 2026-11-09 – End-turn reminder
- `activeUnits(state, player)` in `game.js` (units that can still move or attack, fortified ones excluded); `nextActiveUnit` now uses it, so Tab and the reminder always agree.
- The "End turn" button shows how many units can still act ("End turn · 3"). With idle units the first press (or Enter) only arms it – the button turns orange and reads "Really end?" for 4 s; a second press ends the turn. Shift+Enter ends right away. Fortify a unit (F) to stop being reminded about it.
- Test hook: `window.__game.endTurn()` still ends immediately, `pressEndTurn()` behaves like the button.
- Tests: +1 logic (active units with moves / possible attack / exhausted / fortified, other player's units). Smoke test checks the counter, that the first click only arms the button, and that the second click ends the turn.
- Status: `npm run check` green (44 logic tests + smoke).

## 2026-11-09 – Fortify
- `fortify()` / `canFortify()` in `game.js`, `FORTIFY` in `rules.js`: a unit of the current player that hasn't moved or attacked this turn can dig in. It ends its turn and gets +25 % defense (`defenseValue`) until it moves or attacks; the bonus lasts across turns. Attacking drops the fortification *before* the fight, so it never helps the attacker's counter defense.
- Tab (`nextActiveUnit`) skips fortified units, like sleeping units in other strategy games; clicking still selects them.
- AI: a garrison with nothing to attack fortifies (`holdCity`). Measured with a temporary script (not in the repo), AI with fortify vs. AI without, 100 seeds × both sides: 103 of 199 decided games – neutral, kept for its flavour and so the player sees the AI holding cities.
- UI: "⛨ Fortify" button in the unit panel and key F (then the next unit is selected), small shield next to fortified units, panel line "Fortified …", floater "⛨ fortified" when an AI fortify is visible, synthesized sound `fortify`. Fortifying in the fog is not animated or heard. Help text updated.
- State: `state.version` 13 (optional `unit.fortified`), old saves migrate without change.
- Tests: +2 logic (bonus value, ends the turn, persists, broken by moving and attacking, Tab skips, only current player, event replay, migration; AI garrison digs in). The replay snapshot now includes `fortified`. Smoke test fortifies via the button and the F key (`artifacts/screenshot-fortify.png`).
- Status: `npm run check` green (43 logic tests + smoke).

## 2026-11-09 – Project translated to English (v0.8.0)
- At Vladimír's request the whole project is now in English: in-game texts (UI, help, chronicle, unit/terrain/faction/building names, city names), code comments, test names and messages, and all docs (`CLAUDE.md`, `RULES.md`, `ROADMAP.md`, `LOG.md` incl. history, `README.md`). From now on commits, log entries and reports are in English too.
- Game renamed to **Hex Realm**. Unit symbols on the map are now English initials (W/A/H/S/C). Numbers are formatted with `en-US` (decimal dot).
- No logic or state structure changed (`state.version` stays 12). Saved games keep their old Czech city names and chronicle entries – they are plain strings stored in the save; a new game is fully English.
- Tests: string assertions updated to the English texts (logic test: 'promoted', 'recruited', 'destroyed'; smoke: 'gold/turn', 'Plague', 'river').
- Status: `npm run check` green (41 logic tests + smoke).

## 2026-11-09 – Undo move (v0.7.0)
- **Question for Vladimír (still open):** You answered the question about more AI opponents / scenarios with their own objectives with "no preference" – I take that as no approval yet and am not working on them. Just write "scenarios yes" or "more AI yes".
- The Z key or the "↶ Undo move" button in the panel undoes the last move. Several moves in a row can be undone, but only plain moves that revealed nothing to the player (`isUndoableMove` in `game.js`): no conquest or other event, no newly explored tile, and no foreign unit or foreign city on newly visible tiles. An attack, recruiting, building, a revealing move and ending the turn clear the stack.
- The stack lives only in memory (`main.js`), the game state doesn't change, `state.version` stays 12. Watch out for a trap: the animation plays events directly on top of the "before action" state, so a separate copy of it is stored on the stack (caught by the smoke test).
- "How to play" help updated.
- Tests: +1 logic (a revealing move can't be undone, a move inside explored territory can and the state before it is restored unchanged, a revealed enemy locks the move, conquering a city and attacking can't be undone). The smoke test without fog moves a unit and undoes it with the button and with the Z key (`artifacts/screenshot-undo.png`).
- Status: `npm run check` green (41 logic tests + smoke).

## 2026-11-09 – The chronicle respects the fog of war (v0.6.0)
- **Question for Vladimír (still open):** The remaining phase 3 items – more AI opponents and a campaign/scenarios with their own objectives – change the victory rules, so I won't touch them without your approval (details in the entries below). Also, `dev` has a lot of new stuff since the last merge (v0.4.0–v0.6.0), please merge it into `main`.
- Chronicle entries carry `seen` = the players who saw the action: the originator, the affected player (defender, former owner of a conquered city, owner of a unit hit by plague) and anyone who can see any of the affected tiles at that moment. For combat, visibility is computed before units are lost, so a player always knows about a fallen unit.
- `logFor(state, viewer)` in `game.js` returns the chronicle from a player's point of view; consecutive unseen actions are merged into one line "Enemy actions in the fog of war (N)" (in italics in the UI). Without fog nothing is hidden, and after the game ends everything is revealed. The end of the game is a public entry.
- State structure: `state.version` 12 (optional `seen` on chronicle entries); old entries without `seen` stay public.
- `package-lock.json` had the outdated version 0.4.0 – synced via `npm version`.
- Tests: +1 logic (AI recruiting and building in fog hidden and merged, own actions visible, loss of own unit visible, game end, no fog, migration). The smoke test checks after 5 turns that the chronicle in the UI shows no unseen entry.
- Status: `npm run check` green (40 logic tests + smoke).

## 2026-11-09 – Random events (v0.5.0)
- `HAPPENINGS` in `rules.js`: from round 3, each player has a 15% chance at the start of their turn of an event in a random city of their own:
  - **Bountiful Harvest** (weight 3): +8 gold.
  - **Plague** (weight 2): units in the city and on adjacent tiles (including enemy besiegers) lose 3 HP, but don't die.
  - **Revolt** (weight 2): an ordinary city without its own garrison pays no taxes this turn; with a garrison nothing happens (the capital doesn't revolt). Another reason to keep garrisons in cities.
- `rollHappening()` / `applyHappening()` in `game.js`; the RNG is derived from the seed, round and player, so the state doesn't have to carry generator state and the same game gives the same events. The `happening` event can be replayed (`applyEvent`) and has a sound (new synthesized `boon` / `bane`).
- UI: a bar below the header announces what hit the player at the start of the turn (green = good, red = bad) and disappears at the next end of turn; also an entry in the chronicle ("Plague in the city …" – Czech grammar note, obsolete after translation). The new game dialog has a "Random events" checkbox (remembered); help updated.
- State structure: `state.version` 11 (`happenings`); games in progress from before continue without events so their rules don't change.
- Tests: +2 logic (effect of all three events including a suppressed revolt and the gold cap, event replay; determinism, turning off, no event in round 1, frequency around 15 %, migration). The smoke test triggers a plague and checks the announcement bar (`artifacts/screenshot-happening.png`, width 390 px).
- Status: `npm run check` green (39 logic tests + smoke).

## 2026-11-09 – Rivers (v0.5.0)
- **Question for Vladimír:** I don't have an answer to the question about more AI opponents yet, so I'm not working on it. The next roadmap item "Campaign or scenarios with objectives" would introduce objectives other than conquering all cities (e.g. "hold a city for 15 rounds"), i.e. a change to the victory rules – may I add scenarios with their own objectives as a separate mode alongside the classic game? Until you answer I'm working on my own improvements (written in the roadmap).
- Rivers flow along hex edges (`tile.rivers` = directions to neighbours, stored symmetrically on both tiles). The generator (`buildRivers` in `map.js`) starts a river from Hills/Mountains and runs it "downhill" along edges following the height field until it reaches Water, the edge, another river or the max length. Count: 1 river per ~70 tiles (Small 1, Medium 2, Large 4). Rivers have their own RNG, so terrain, cities and roads stayed the same for all seeds.
- `RIVER` in `rules.js`: crossing costs +1 movement point (`stepCost`), a road on both sides = a bridge with no surcharge. A unit attacked in melee across a river gets +25 % defense (`riverDefense`, only the attacked unit, not the counterattack). The AI takes this into account automatically via `reachable` and `previewAttack`.
- Drawing: a blue double line along the edge, a wooden bridge on roads; darkened in fog. The panel for a tile with a river shows the rules, the attack preview says "Attack across a river". "How to play" help updated.
- State structure: `state.version` 10, old maps load without rivers.
- Tests: +2 logic (rivers symmetric, not over Water, deterministic, enough of them on all sizes; crossing cost, bridge, defender bonus, reach, migration). The smoke test hovers over a river tile on a Large map, checks the description and saves `artifacts/screenshot-rivers.png`.
- Status: `npm run check` green (37 logic tests + smoke).

## 2026-11-08 – Summary of a long run → v0.4.0
- **Question for Vladimír:** The next roadmap task is "More AI opponents". It's a big rework (everything assumes two players) and it changes the victory rules: instead of "the AI loses all its cities" it would be "all opponents lose all their cities". Should the AIs also fight each other, or only you? Until you answer I'm not working on it (RULES.md: changes to victory rules).
- At the request for a "much longer run" I did 10 tasks instead of the usual max 3, each tested and committed separately: AI difficulty, touch controls, buildings, experience, Spearman and Catapult, roads, better AI, factions, main menu with map size, sounds, statistics. Phases 1 and 2 are done; phase 3 has more AI opponents and the campaign left.
- Version 0.4.0 (`state.version` 9). Saved games from all previous versions are converted (migration tests for each step).
- Status: `npm run check` green (35 logic tests + smoke with 10 screenshots in `artifacts/`).

## 2026-11-08 – Statistics and strength chart
- `state.history`: at the start of each round (and at game end) army strength, number of cities and gold of both sides are recorded. `armyPower()` = unit cost weighted by HP and rank.
- `state.stats`: units destroyed and lost, cities conquered.
- New `src/stats.js`: `chartSvg()` produces a line chart as an SVG string (no library), `summaryRows()` a summary table.
- UI: a collapsible "Statistics" panel (can also be opened during the game), opens by itself at game end. The game-over banner shows the round and has a "New game" button. After the game ends, units are no longer drawn as exhausted.
- State structure: `state.version` 9 (`history`, `stats`), old games start collecting statistics from loading.
- Tests: +1 logic (recorded once per round and at game end, destroyed = lost, the winner has conquered cities, chart without NaN even for 0–1 points, migration). The smoke test plays a Small map to the end and checks the banner, the open panel and both charts (`artifacts/screenshot-end.png`).
- Status: `npm run check` green (35 logic tests + smoke).

## 2026-11-08 – Sound effects
- New `src/sound.js`: all sounds are synthesized (oscillators + filtered noise), no recordings or external files. Sounds: step, hit, destruction, promotion, city conquered/lost, building, recruiting, click, victory and defeat jingles.
- `soundFor(event)` maps game events to sounds; the animator has a new `onShow` callback, so only what the player actually sees makes a sound (not AI moves in the fog). A limiter plays the same sound at most once per 90 ms (a skipped animation doesn't trigger a cacophony).
- The `AudioContext` is created only on the first gesture (browser rules); the module can be imported in Node too.
- A ♪ toggle next to the game title; the choice is remembered in localStorage.
- Tests: +1 logic (event mapping, every event from a real game has an existing sound, limiter, playback without AudioContext doesn't crash). The smoke test toggles sound off and back on.
- Status: `npm run check` green (34 logic tests + smoke).

## 2026-11-08 – Main menu and map size
- `MAP_SIZES` in `rules.js`: Small 10×8 (4 cities), Medium 14×10 (6), Large 20×14 (10). `createGame({ size })`.
- On the first visit (no saved game) the new game dialog opens by itself as the main menu (without the game-loss warning). The size options are generated from `rules.js` and remembered.
- The zoomed map on mobile has a natural width based on the map size (CSS variable `--zoom-w`).
- I split the original task "Main menu, choice of map size and number of AIs": more AI opponents is a separate task in the roadmap. The code assumes two players everywhere (turn order, victory, colours, fog, factions), so it needs its own run.
- Tests: +1 logic (all sizes: dimensions, number of cities, connectivity, AI vs AI finishes). The smoke test checks that the menu opens on the first visit (desktop and phone) and saves `screenshot-menu.png` / `screenshot-menu-mobile.png`.
- Status: `npm run check` green (33 logic tests + smoke).

## 2026-11-08 – Factions
- `FACTIONS` in `rules.js` (generic entries, missing = no bonus):
  - **Kingdom**: +1 gold per city, Walls 10 cheaper.
  - **Horde**: Horsemen 4 cheaper and with +1 movement, 5 gold of loot per conquered city.
  - **Forest Folk**: Forest costs 1 movement and gives an extra +25 % defense, Archers 3 cheaper.
- Helpers in `game.js`: `factionOf`, `unitMove`, `buildingCost`, `terrainDefense`; `cityIncome(city, state)` and `stepCost(..., unit)` take the faction into account. **API change:** `unitCost(state, city, type)` (previously `unitCost(city, type)`).
- The player picks a faction in the new game dialog (options generated from `rules.js`), the AI gets a different one based on the seed. The panel shows "You: … · AI: …".
- The AI recruits more of the units its faction gets cheaper and reacts more strongly to visible Horsemen (2 Spearmen per Horseman in the target ratio).
- Balance (temporary script, AI vs AI, 40 seeds × all 6 faction pairings): the Horde with only cheaper Horsemen was at 43 %, with 10 gold loot at 64 %, with 5 gold loot even. Result after all adjustments: Kingdom 56 %, Horde 48 %, Forest Folk 46 % (noise at 160 games is roughly ±4 %).
- State structure: `state.version` 8 (`factions`), old games play without factions.
- Tests: +2 logic (bonuses of each faction including Forest and loot, the AI has a different faction, migration, AI vs AI with all factions).
- Status: `npm run check` green (32 logic tests + smoke). Phases 1 and 2 of the roadmap are done.

## 2026-11-08 – Better AI
- `planStrike()`: the AI tries an attack from every reachable tile and picks the best "move and attack" combination (terrain affects the counterattack).
- Concentration: ranged units and Catapults move first, attack scoring prefers weakened and more expensive targets, so melee finishes off what the ranged units softened up.
- City defense: `assignGarrisons()` – when a visible enemy is within 2 tiles of an own city, a unit stays in it, or the nearest one that can make it goes there. The garrison attacks from the city as usual.
- Retreat: a unit below 25 % HP with an enemy nearby retreats to an own city or as far from enemies as possible, and attacks only on a sure hit.
- Measurement (temporary script, not in the repo): the new AI vs the previous one on 100 seeds × both sides = **118 of 200 wins (59 %)**. Tried and rejected variants: passive garrison (only safe attacks) – much worse (21/60); watching threats within 3 tiles – worse; army cohesion (penalty for exposed tiles) – no effect; retreat from 40 % HP – slightly worse. Hence the chosen thresholds of 2 tiles and 25 %.
- Tests: +3 logic (a threatened empty city gets a garrison and has it after the turn; a badly wounded unit retreats and doesn't attack; a Horseman rides up and finishes off a weakened Warrior).
- Status: `npm run check` green (30 logic tests + smoke).

## 2026-11-08 – Roads
- The map generator builds roads: a minimum spanning tree between all cities, each segment follows the cheapest path through terrain and merges with already built road (`buildRoads` in `map.js`). The map stays deterministic by seed.
- `stepCost()` in `game.js`: a step from road to road costs `ROAD_COST` = 0.5 movement points (otherwise the terrain of the target tile). Path, reach and AI use it automatically.
- Drawing: a brown road from the tile centre to neighbours with a road, so fog darkens it together with the tile. The hover panel shows "road". Movement points are shown including halves.
- I left out rivers (the task said "roads or rivers") and put them in Ideas.
- State structure: `state.version` 7 (`tile.road`); old saved maps load without roads.
- Smoke test: the step that builds a Market now starts in a fresh game – thanks to the faster AI on roads, the passive player in the smoke test gets occupied sooner.
- Tests: +1 logic (roads connect all cities and form one network, only over passable terrain, a road step is cheaper, migration). The path test computes the cost via `stepCost`.
- Status: `npm run check` green (27 logic tests + smoke).

## 2026-11-08 – Spearman and Catapult
- Spearman (12 gold, attack 3, defense 4): `bonusVs: { horseman: 1 }` – double strength against Horsemen in attack, defense and counterattack.
- Catapult (20 gold, attack 6, defense 1, movement 1, range 2, 7 HP): `siege: 0.5` – +50 % against units in cities and ignores Walls (not the base city bonus).
- Combat: new `vsMult()` and internal `attackPower()`; `defenseValue(state, unit, attacker)` takes the attacker into account. Without an attacker it returns the same as before (tooltip, `cityInfo`).
- The AI recruits according to a target army ratio (`pickRecruit`): more Spearmen when it sees enemy Horsemen, Catapults from round 8.
- UI: ability description in the unit panel and in the recruit button tooltip.
- Tests: +3 logic (Spearman vs Horseman in attack and defense and no bonus against a Warrior; Catapult vs a garrison with Walls vs an Archer; the AI answers Horsemen with Spearmen and recruits both new types in simulations).
- Status: `npm run check` green (26 logic tests + smoke).

## 2026-11-08 – Experience and promotion
- `RANKS` and `XP` in `rules.js`: Recruit → Veteran (3 XP) → Elite (7 XP), each rank +15 % attack and defense (counterattack too), promotion heals 3 HP.
- XP: attack +1, destroying the target +1 extra, surviving an attack +1 (defender). `rankOf()`, `rankMult()` and internal `gainXp()` in `game.js`.
- The attack event now carries the resulting HP and XP of both sides, so replay (`applyEvent`) matches exactly, promotion included. The replay test now compares XP too.
- UI: gold stars above the unit, the panel shows the actual attack/defense with bonus and a line "Veteran ★ · XP 4/7"; on promotion a "★ promotion" pops up.
- State structure: `state.version` 6 (`unit.xp`), migration fills in 0.
- Tests: +2 logic (XP for attack/defense/destruction; rank thresholds, attack and defense bonus, promotion with healing and a chronicle entry).
- Status: `npm run check` green (23 logic tests + smoke).

## 2026-11-08 – Buildings in cities
- `BUILDINGS` in `rules.js`: Walls (20 gold, garrison +50 % defense), Market (25 gold, +2 gold per round), Barracks (20 gold, recruiting 3 gold cheaper). The effects are in `BUILDING_EFFECTS` so they can be tuned in one place.
- `build()`, `hasBuilding()`, `unitCost()`, `cityDefenseMult()` in `game.js`; income, defense and recruiting cost take them into account. Buildings stay with the new owner when a city is conquered (so conquest pays off more).
- The AI builds from surplus gold (reserve of 12 for units): a threatened city gets Walls, otherwise Market and Barracks, capital first.
- UI: "Recruit" and "Build" sections in the city panel with cost and description, built buildings as tags; on the map a stone rim (Walls), a coin (Market) and a pennant (Barracks).
- Minor: chronicle messages now read "X recruited (city)" (Czech grammar note, obsolete after translation).
- State structure: `state.version` 5 (`city.buildings`), migration fills in empty buildings.
- Tests: +2 logic (cost, no double building and no building in a foreign city, Market raises income, Walls raise defense and match `cityInfo`, Barracks make recruiting cheaper; the AI builds from surplus; migration). The smoke test builds a Market with the button in the panel (`artifacts/screenshot-city-panel.png`).
- Status: `npm run check` green (21 logic tests + smoke).

## 2026-11-08 – Touch controls
- New `src/input.js` with the pure function `decideTap()`: what a click/tap means (select, move, attack, preview). The mouse acts immediately; touch (pointerType touch/pen) first shows the path or attack estimate in the panel and performs the action only on a second tap on the same tile.
- On narrow screens there is a "Zoom map" button: the map is then 820 px wide and scrolls inside its frame (the page itself doesn't scroll horizontally, checked by the smoke test). A tile is then ~56 px on a phone instead of ~27 px.
- No floating tooltip on touch (it would be in the way of the finger); the preview is in the side panel.
- Fix of an old drawing bug: terrain detail (trees, hills, mountains) overwrote the hex path, so the reach highlight, fog darkening and outline on Forest/Hills/Mountains were drawn only on the last tree/hill.
- Tests: +2 logic (preview → confirm for both move and attack, cancel by tapping elsewhere, an enemy in fog can't be selected). The smoke test now launches a phone with touch (`hasTouch`), zooms the map, selects a unit, checks that the first tap doesn't move and the second does, and saves `artifacts/screenshot-touch.png`.
- Status: `npm run check` green (19 logic tests + smoke).

## 2026-11-08 – AI difficulty selection (run for v0.4.0)
- At Vladimír's request this run is longer than the usual max 3 tasks.
- `DIFFICULTY` in `rules.js`: Easy / Normal / Hard. Changes the AI's starting and per-round gold, its caution when attacking and whether it sees through the fog.
- On Easy and Normal the AI now respects the fog of war: it targets only known cities and visible enemies, otherwise it explores (`aiKnowledge`, `goalsFor` in `ai.js`). The Hard AI sees the whole map as before.
- A "New game" dialog (HTML `<dialog>`) with difficulty and fog options; the last choice is remembered in localStorage. The difficulty is shown in the side panel.
- State structure: `state.version` 4 (`difficulty`), old games get "Normal".
- Tests: +2 logic (gold/income by difficulty, the Normal AI doesn't know the player's city at the start, a 6-game simulation: the Hard AI does better than Easy). The smoke test goes through the dialog (Hard, no fog) and saves `artifacts/screenshot-dialog.png`.
- Balance note: the "Normal" AI is now weaker than before because it no longer cheats. Anyone who wants the original strength has "Hard".
- Status: `npm run check` green (17 logic tests + smoke).

## 2026-11-08 – Version indicator (v0.3.0)
- At Vladimír's request: the header shows the game version next to the title (`v0.3.0`, with the date on mouse hover).
- The version lives in `src/version.js` and must match `package.json` – a new test guards this, and the smoke test checks it actually appears in the header.
- Retroactive numbering: 0.1 foundation, 0.2 path/Tab/city info, 0.3 animations and fog of war. `CLAUDE.md` now says to bump the version in every run.
- Status: `npm run check` green (15 logic tests + smoke).

## 2026-11-08 – Fog of war
- `visibleTiles()`, `updateExplored()`, `exploredTiles()` in `game.js`. Unit sight is in `rules.js` (`sight`: Warrior and Archer 2, Horseman 3), cities 2, Hills +1 (`VISION`).
- Explored tiles are remembered in `state.explored` (array of keys per player, JSON). `createGame({ fog })` can turn fog off; after the game ends the whole map is revealed.
- Drawing: an unexplored tile is dark, an explored but currently invisible one is dimmed, foreign units in fog are not drawn and can't be clicked. The AI turn is animated only where the player can see it.
- State structure: `state.version` 3 (`fog`, `explored`), migration from versions 1 and 2 in `migrateState()`.
- Tests: +1 logic (sight around units, enemy capital hidden at start, explored ⊇ visible and doesn't shrink after moving, no fog / after game end everything visible); the migration test checks that `explored` is computed.
- Status: `npm run check` green (14 logic tests + smoke).
- Known limitations (deliberately left for later, noted in Ideas): the AI still sees the whole map; the chronicle lists AI actions in the fog too; movement reach doesn't account for moving onto a tile with a hidden enemy unit (that tile simply can't be selected, which somewhat gives away that something is there).

## 2026-11-08 – Movement and attack animations
- Actions in `game.js` write events to `state.events` (move with path, attack with damage, recruiting, conquest). `drainEvents()` collects them, `applyEvent()` can replay them on a copy of the state.
- New `src/anim.js`: plays events on a copy of the state from before the action – units walk the path step by step, the attacker lunges, damage numbers pop up over targets, "Conquered!" on conquest. Both the AI turn and player actions are animated.
- Clicking the map or Esc skips the animation; with `prefers-reduced-motion` nothing is animated at all.
- State structure: `state.version` raised to 2 (`events` field). `migrateState()` converts saved version 1 games, so games in progress aren't lost.
- Tests: +3 logic (replaying the events of an AI turn gives exactly the same state as the real turn on 4 seeds, the move event carries the path, version 1 migration). The smoke test runs animations sped up, saves a frame in the middle of the AI turn (`artifacts/screenshot-anim.png`) and checks moving a unit by clicking.
- Status: `npm run check` green (13 logic tests + smoke).

## 2026-11-08 – City income and defense on hover
- `cityInfo()` and `cityIncome()` in `game.js`; the city defense bonus is the constant `CITY_DEF_BONUS` (previously hard-coded 1.25 in `defenseValue`).
- City tooltip (owner, income, garrison defense, garrison) + the same data in the side panel on hover and when a city is selected.
- The tooltip stays inside the window (`placeTip`).
- Tests: +1 logic (sum of city incomes = `incomeOf`, defense percentage = `defenseValue`). The smoke test hovers over its own city, checks the tooltip text and saves `artifacts/screenshot-city.png`.
- Status: `npm run check` green (10 logic tests + smoke).
- Observation: neutral city names in the chronicle are not declined (Czech grammar note, obsolete after translation) – minor thing for later.

## 2026-11-08 – Movement path and "Next unit" (Tab)
- `pathTo()` in `game.js`: the cheapest path to the target; `reachable()` now shares the same search (`searchMoves`), so path and reach can't disagree.
- Hovering over a reachable tile draws a yellow line with an arrow and dots on the intermediate tiles.
- `nextActiveUnit()` + the Tab key and the "Next unit" button: cycles through units that can still move or attack.
- Tests: +2 logic (path over adjacent tiles with cost equal to reach, Tab cycling). The smoke test now presses Tab and hovers over the farthest tile; the screenshot shows the arrow.
- Status: `npm run check` green (9 logic tests + smoke).
- Note for next time: hover doesn't exist on touch devices – it will be good to show the path when confirming a move (task "Touch controls").

## 2026-11-08 – Game foundation
- 14×10 hex map with a terrain generator (deterministic by seed, starting cities always connected).
- 3 unit types, combat with counterattack and terrain bonuses, 6 cities (2 capitals + 4 neutral), gold income, recruiting.
- AI: attacks when it pays off, otherwise heads for cities and units, recruits.
- UI: HUD, unit/city panel, chronicle, tooltip with combat estimate, saving to localStorage.
- Tests: 7 logic (including an AI vs AI simulation), smoke test in headless Chrome + screenshots.
- Status: `npm run check` green.
